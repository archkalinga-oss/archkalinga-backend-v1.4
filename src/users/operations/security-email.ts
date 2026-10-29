import type { EntityManager } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { encryptDeliverySecret } from '../security/token-crypto.js';
import { readEnvironment } from '../../configuration/environment.js';

export async function queueSecurityEmail(
  manager: EntityManager,
  userId: string,
  to: string,
  template: 'verify-email' | 'reset-password' | 'login-otp',
  token: string,
  sessionId?: string,
): Promise<void> {
  await manager.query(
    'insert into event_deliveries(id,event_type,payload) values ($1,$2,$3::jsonb)',
    [
      randomUUID(),
      'SECURITY_EMAIL',
      JSON.stringify({
        kind: 'EMAIL',
        userId,
        to,
        template,
        encryptedToken: encryptDeliverySecret(
          token,
          readEnvironment().jwtSecret,
        ),
        ...(sessionId ? { sessionId } : {}),
      }),
    ],
  );
}
