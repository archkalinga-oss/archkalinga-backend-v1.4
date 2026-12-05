import { expect, it } from 'vitest';
import { readEnvironment } from './environment.js';
import { databaseOptions } from '../database/data-source.js';

it('allowlists exact web origins while preserving a canonical email-link origin', () => {
  const base = {
    SECRET_KEY: 'test-key',
    WEB_ORIGIN: 'https://archkalinga.com',
  };
  expect(readEnvironment({ ...base, WEB_ORIGINS: '' }).webOrigins).toEqual([
    'https://archkalinga.com',
  ]);
  expect(
    readEnvironment({
      ...base,
      WEB_ORIGINS: 'https://www.archkalinga.com,https://archkalinga.com',
    }),
  ).toMatchObject({
    webOrigin: 'https://archkalinga.com',
    webOrigins: ['https://archkalinga.com', 'https://www.archkalinga.com'],
  });
  for (const value of [
    '*',
    'null',
    'https://archkalinga.com/path',
    'https://archkalinga.com/',
    'https://user:pass@archkalinga.com',
    'https://archkalinga.com,',
  ])
    expect(() => readEnvironment({ ...base, WEB_ORIGINS: value })).toThrow(
      'INVALID_WEB_ORIGIN',
    );
});

it('trusts no proxy by default and accepts only explicit proxy IP addresses', () => {
  const base = { SECRET_KEY: 'test-key' };
  expect(readEnvironment(base).trustedProxyAddresses).toEqual([]);
  expect(
    readEnvironment({ ...base, TRUSTED_PROXY_ADDRESSES: '  ' })
      .trustedProxyAddresses,
  ).toEqual([]);
  expect(
    readEnvironment({
      ...base,
      TRUSTED_PROXY_ADDRESSES: '172.30.14.2, ::1,172.30.14.2',
    }).trustedProxyAddresses,
  ).toEqual(['172.30.14.2', '::1']);
  for (const value of [
    'true',
    '1',
    'loopback',
    '0.0.0.0/0',
    '172.30.14.0/28',
    'proxy',
    '127.0.0.1,',
    '999.1.1.1',
  ])
    expect(() =>
      readEnvironment({ ...base, TRUSTED_PROXY_ADDRESSES: value }),
    ).toThrow('INVALID_TRUSTED_PROXY_ADDRESSES');
});

it('uses 1.2 database variable names with port 5432 and separate 1.4 database', () => {
  const config = databaseOptions({
    POSTGRES_USER: 'fixture',
    POSTGRES_PASSWORD: 'fixture',
  });
  expect(config).toMatchObject({
    port: 5432,
    database: 'archkalinga_v14',
    synchronize: false,
    migrationsRun: false,
  });
});

it('refuses existing app databases even when a URL takes precedence', () => {
  expect(() =>
    databaseOptions({
      DATABASE_URL:
        'postgresql://fixture:fixture@localhost:5432/archkalinga_v13',
    }),
  ).toThrow('V14_DATABASE_REQUIRED');
  expect(
    databaseOptions({
      DATABASE_URL:
        'postgresql://fixture:fixture@localhost:5432/archkalinga_v14_test',
      POSTGRES_DB: 'archkalinga_v13',
    }),
  ).toHaveProperty('url');
});

it('requires signing configuration and explicit live-email credentials', () => {
  expect(() => readEnvironment({})).toThrow('SECRET_KEY_REQUIRED');
  expect(() =>
    readEnvironment({ SECRET_KEY: 'a'.repeat(32), EMAIL_PROVIDER: 'resend' }),
  ).toThrow('RESEND_API_KEY_REQUIRED');
  expect(
    readEnvironment({ SECRET_KEY: 'a'.repeat(32), NODE_ENV: 'test' }),
  ).toMatchObject({
    emailProvider: 'test',
    port: 7014,
    jwtIssuer: 'archkalinga-v1.4',
  });
});

it('uses the v1.2 SECRET_KEY name and accepts its local development configuration', () => {
  expect(readEnvironment({ SECRET_KEY: 'local-dev-key' }).jwtSecret).toBe(
    'local-dev-key',
  );
  expect(() => readEnvironment({ JWT_SECRET: 'a'.repeat(32) })).toThrow(
    'SECRET_KEY_REQUIRED',
  );
});

it('requires a strong configured key in production without generating or changing credentials', () => {
  expect(() =>
    readEnvironment({
      SECRET_KEY: 'local-dev-key',
      NODE_ENV: 'production',
      EMAIL_PROVIDER: 'test',
    }),
  ).toThrow('SECRET_KEY_TOO_SHORT_FOR_PRODUCTION');
  expect(
    readEnvironment({
      SECRET_KEY: 'a'.repeat(32),
      NODE_ENV: 'production',
      EMAIL_PROVIDER: 'test',
    }).jwtSecret,
  ).toBe('a'.repeat(32));
});
