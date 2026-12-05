import type { Environment } from './interfaces/environment.js';
import { readTrustedProxyAddresses } from './read-trusted-proxy-addresses.js';
import { readWebOrigins } from './read-web-origins.js';

function integer(value: string | undefined, fallback: number): number {
  const result = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(result) || result < 1 || result > 65535)
    throw new Error('INVALID_CONFIGURATION');
  return result;
}

export function readEnvironment(
  source: NodeJS.ProcessEnv = process.env,
): Environment {
  const nodeEnvironment = source.NODE_ENV ?? 'development';
  const jwtSecret = source.SECRET_KEY ?? '';
  if (!jwtSecret.trim()) throw new Error('SECRET_KEY_REQUIRED');
  if (nodeEnvironment === 'production' && jwtSecret.length < 32)
    throw new Error('SECRET_KEY_TOO_SHORT_FOR_PRODUCTION');
  const emailProvider =
    source.EMAIL_PROVIDER ??
    (nodeEnvironment === 'production' ? 'resend' : 'test');
  if (emailProvider !== 'resend' && emailProvider !== 'test')
    throw new Error('INVALID_EMAIL_PROVIDER');
  if (emailProvider === 'resend' && !source.RESEND_API_KEY?.trim())
    throw new Error('RESEND_API_KEY_REQUIRED');
  const webOrigin = source.WEB_ORIGIN ?? 'http://localhost:3000';
  const webOrigins = readWebOrigins(webOrigin, source.WEB_ORIGINS);
  return {
    nodeEnvironment,
    jwtSecret,
    emailProvider,
    port: integer(source.PORT ?? source.SERVER_PORT, 7014),
    host: source.HOST ?? '127.0.0.1',
    webOrigin,
    webOrigins,
    trustedProxyAddresses: readTrustedProxyAddresses(
      source.TRUSTED_PROXY_ADDRESSES,
    ),
    jwtIssuer: source.JWT_ISSUER ?? 'archkalinga-v1.4',
    jwtAudience: source.JWT_AUDIENCE ?? 'archkalinga-client',
    s3Bucket: source.S3_BUCKET ?? 'archkalinga-v14',
    s3Region: source.S3_REGION ?? 'us-east-1',
    s3Endpoint: source.S3_ENDPOINT,
    resendApiKey: source.RESEND_API_KEY,
    emailFrom: source.EMAIL_FROM ?? 'notifications@example.test',
  };
}
