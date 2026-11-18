import { userSessionRead } from '../src/users/queries/relation-reads.js';
import 'reflect-metadata';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';
import { Database } from '../src/database/database.js';
import { AccountService } from '../src/users/services/account.service.js';
import { ArgonPasswordHasher } from '../src/users/services/argon-password-hasher.js';
import { SessionService } from '../src/users/services/session.service.js';
import { User } from '../src/users/entities/user.entity.js';
import { UserSession } from '../src/users/entities/user-session.entity.js';
import { BackgroundJob } from '../src/common/background-jobs/entities/background-job.entity.js';
import {
  decryptDeliverySecret,
  verifyToken,
} from '../src/users/services/token-crypto.js';
import { readEnvironment } from '../src/configuration/environment.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let accounts: AccountService;

let sessions: SessionService;

process.env.SECRET_KEY = 'isolated-test-secret-must-be-at-least-thirty-two';

process.env.NODE_ENV = 'test';

beforeAll(async () => {
  isolated = await isolatedDatabase();
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  const passwordHasher = new ArgonPasswordHasher();
  accounts = new AccountService(db, passwordHasher);
  sessions = new SessionService(db, passwordHasher);
});

afterAll(async () => {
  if (isolated) await isolated.close();
});

async function securityToken(email: string, template: string): Promise<string> {
  const rows = await isolated.source.manager.find(BackgroundJob, {
    where: { eventType: 'SECURITY_EMAIL' },
    order: { createdAt: 'DESC' },
  });
  const found = rows.find(
    (row) =>
      typeof row.payload === 'object' &&
      row.payload !== null &&
      !Array.isArray(row.payload) &&
      row.payload.to === email &&
      row.payload.template === template,
  );
  const payload = found?.payload;
  if (
    typeof payload !== 'object' ||
    payload === null ||
    Array.isArray(payload) ||
    typeof payload.encryptedToken !== 'string'
  )
    throw new Error('Missing encrypted security delivery');
  return decryptDeliverySecret(
    payload.encryptedToken,
    readEnvironment().jwtSecret,
  );
}

async function verifiedAccount(email: string) {
  await accounts.signup({
    email,
    password: 'correct-password-123',
    displayName: 'Test person',
  });
  const token = await securityToken(email, 'verify-email');
  await accounts.verifyEmail(token, email);
  return token;
}

it('consumes account verification once across concurrent decisions and stores no plaintext delivery credential', async () => {
  const email = 'verify@example.test';
  await accounts.signup({
    email,
    password: 'correct-password-123',
    displayName: 'Test person',
  });
  const token = await securityToken(email, 'verify-email');
  expect(token).toMatch(/^[0-9]{6}$/);
  await expect(
    accounts.verifyEmail(token, 'other@example.test'),
  ).rejects.toMatchObject({ code: 'INVALID_SECURITY_TOKEN' });
  const results = await Promise.allSettled([
    accounts.verifyEmail(token, email),
    accounts.verifyEmail(token, email),
  ]);
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  await expect(accounts.verifyEmail(token, email)).rejects.toMatchObject({
    code: 'INVALID_SECURITY_TOKEN',
  });
  const user = await isolated.source.manager.findOneByOrFail(User, { email });
  expect(user.verificationTokenHash).toBeNull();
  expect(user.emailVerifiedAt).toBeInstanceOf(Date);
  const rows = await isolated.source.manager.find(BackgroundJob, {
    where: { eventType: 'SECURITY_EMAIL' },
  });
  expect(JSON.stringify(rows)).not.toContain(token);
});

it('serializes refresh replay and commits session revocation despite returning an error', async () => {
  const email = 'refresh@example.test';
  await verifiedAccount(email);
  const login = await sessions.login(email, 'correct-password-123');
  if ('otpRequired' in login) throw new Error('Unexpected OTP');
  const refreshed = await sessions.refresh(login.refreshToken);
  expect(refreshed.refreshToken).not.toBe(login.refreshToken);
  await expect(sessions.refresh(login.refreshToken)).rejects.toMatchObject({
    code: 'REFRESH_REUSE_DETECTED',
  });
  await expect(sessions.refresh(refreshed.refreshToken)).rejects.toMatchObject({
    code: 'SESSION_REVOKED',
  });
  const claims = await verifyToken(
    refreshed.accessToken,
    'access',
    readEnvironment(),
  );
  expect(
    (
      await isolated.source.manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: claims.sid },
      })
    ).revokedAt,
  ).toBeInstanceOf(Date);
});

it('concurrent password reset consumes once and revokes every existing device', async () => {
  const email = 'reset@example.test';
  await verifiedAccount(email);
  await sessions.login(email, 'correct-password-123');
  await sessions.login(email, 'correct-password-123');
  await expect(
    accounts.requestSecurityEmail(email, 'reset-password'),
  ).resolves.toEqual({ accepted: true });
  const token = await securityToken(email, 'reset-password');
  const results = await Promise.allSettled([
    accounts.resetPassword(token, 'replacement-password-123', email),
    accounts.resetPassword(token, 'replacement-password-123', email),
  ]);
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  const user = await isolated.source.manager.findOneByOrFail(User, { email });
  const devices = await isolated.source.manager.find(UserSession, {
    ...userSessionRead,
    where: { user: { id: user.id } },
  });
  expect(devices).toHaveLength(2);
  expect(devices.every((row) => row.revokedAt !== null)).toBe(true);
  await expect(
    accounts.resetPassword(token, 'replacement-password-123', email),
  ).rejects.toMatchObject({ code: 'INVALID_SECURITY_TOKEN' });
  await expect(
    sessions.login(email, 'correct-password-123'),
  ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  await expect(
    sessions.login(email, 'replacement-password-123'),
  ).resolves.toHaveProperty('accessToken');
});

it('keeps verification resend and disabled-account reset responses unchanged', async () => {
  await expect(
    accounts.requestSecurityEmail(
      'missing-resend@example.test',
      'verify-email',
    ),
  ).resolves.toEqual({ accepted: true });
  const email = 'disabled-reset@example.test';
  await verifiedAccount(email);
  await isolated.source.manager.update(
    User,
    { email },
    { disabledAt: new Date() },
  );
  const before = await isolated.source.manager.count(BackgroundJob);
  await expect(
    accounts.requestSecurityEmail(email, 'reset-password'),
  ).resolves.toEqual({ accepted: true });
  expect(await isolated.source.manager.count(BackgroundJob)).toBe(before);
  expect(
    (await isolated.source.manager.findOneByOrFail(User, { email }))
      .resetTokenHash,
  ).toBeNull();
});

it('retains durable failed-login lockout while each failed request rejects', async () => {
  const email = 'lockout@example.test';
  await verifiedAccount(email);
  for (let i = 0; i < 5; i++)
    await expect(sessions.login(email, 'incorrect')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
  await expect(
    sessions.login(email, 'correct-password-123'),
  ).rejects.toMatchObject({ code: 'LOGIN_LOCKED' });
  expect(
    (await isolated.source.manager.findOneByOrFail(User, { email }))
      .failedLoginCount,
  ).toBe(5);
});

it('concurrent refresh consumes one rotation and detected reuse revokes the shared session', async () => {
  const email = 'concurrent-refresh@example.test';
  await verifiedAccount(email);
  const login = await sessions.login(email, 'correct-password-123');
  if ('otpRequired' in login) throw new Error('Unexpected OTP');
  const results = await Promise.allSettled([
    sessions.refresh(login.refreshToken),
    sessions.refresh(login.refreshToken),
  ]);
  expect(
    results.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1);
  expect(results.filter((result) => result.status === 'rejected')).toHaveLength(
    1,
  );
  const success = results.find((result) => result.status === 'fulfilled');
  if (!success || success.status !== 'fulfilled')
    throw new Error('Missing successful rotation');
  await expect(
    sessions.refresh(success.value.refreshToken),
  ).rejects.toMatchObject({ code: 'SESSION_REVOKED' });
});

it('requires and consumes an OTP challenge once under concurrent validation', async () => {
  const email = 'otp@example.test';
  await verifiedAccount(email);
  const initial = await sessions.login(email, 'correct-password-123');
  if ('otpRequired' in initial) throw new Error('Unexpected initial OTP');
  const claims = await verifyToken(
    initial.accessToken,
    'access',
    readEnvironment(),
  );
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  const { OtpService } = await import('../src/users/services/otp.service.js');
  const otp = new OtpService(db);
  await otp.configure({ userId: claims.sub, sessionId: claims.sid }, true);
  const login = await sessions.login(email, 'correct-password-123');
  if (!('otpRequired' in login)) throw new Error('OTP was bypassed');
  const code = await securityToken(email, 'login-otp');
  const results = await Promise.allSettled([
    otp.validate(login.challengeToken, code),
    otp.validate(login.challengeToken, code),
  ]);
  expect(
    results.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1);
  await expect(otp.validate(login.challengeToken, code)).rejects.toMatchObject({
    code: 'INVALID_OTP',
  });
});

it('session search filters only the current user devices before pagination and escapes wildcard text', async () => {
  const email = 'session-search@example.test';
  await verifiedAccount(email);
  const first = await sessions.login(
    email,
    'correct-password-123',
    'Work_%_Laptop',
  );
  if ('otpRequired' in first) throw new Error('Unexpected OTP');
  await sessions.login(email, 'correct-password-123', 'WorkAXZLaptop');
  const claims = await verifyToken(
    first.accessToken,
    'access',
    readEnvironment(),
  );
  const otherEmail = 'other-session-search@example.test';
  await verifiedAccount(otherEmail);
  await sessions.login(otherEmail, 'correct-password-123', 'Work_%_Laptop');
  const rows = await sessions.list(
    { userId: claims.sub, sessionId: claims.sid },
    0,
    1,
    '_%_',
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]?.deviceName).toBe('Work_%_Laptop');
  expect(rows[0]?.current).toBe(true);
  expect(rows[0]?.id).toBe(claims.sid);
});

it('expires codes and commits five-attempt invalidation despite failed verification', async () => {
  const email = 'limited-code@example.test';
  await accounts.signup({
    email,
    password: 'correct-password-123',
    displayName: 'Code attempts',
  });
  const token = await securityToken(email, 'verify-email');
  const wrong = token === '123456' ? '654321' : '123456';
  for (let attempt = 0; attempt < 5; attempt++) {
    await expect(accounts.verifyEmail(wrong, email)).rejects.toMatchObject({
      code: 'INVALID_SECURITY_TOKEN',
    });
  }
  const user = await isolated.source.manager.findOneByOrFail(User, { email });
  expect(user.failedLoginCount).toBe(5);
  expect(user.verificationTokenHash).toBeNull();
  await expect(accounts.verifyEmail(token, email)).rejects.toMatchObject({
    code: 'INVALID_SECURITY_TOKEN',
  });
  const expiredEmail = 'expired-code@example.test';
  await accounts.signup({
    email: expiredEmail,
    password: 'correct-password-123',
    displayName: 'Expired',
  });
  const expired = await securityToken(expiredEmail, 'verify-email');
  await isolated.source.manager.update(
    User,
    { email: expiredEmail },
    { verificationExpiresAt: new Date(Date.now() - 1) },
  );
  await expect(
    accounts.verifyEmail(expired, expiredEmail),
  ).rejects.toMatchObject({ code: 'INVALID_SECURITY_TOKEN' });
});
