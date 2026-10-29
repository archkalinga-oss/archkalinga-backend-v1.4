import { expect, it } from 'vitest';
import { readEnvironment } from './environment.js';
import { databaseOptions } from '../database/data-source.js';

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
