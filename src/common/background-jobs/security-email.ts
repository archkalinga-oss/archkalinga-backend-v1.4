import type { EntityManager } from 'typeorm';
import { queryRows } from '../../database/query.js';
import { readEnvironment } from '../../configuration/environment.js';
import {
  decryptDeliverySecret,
  hashToken,
} from '../../users/services/token-crypto.js';
import {
  emailSubject,
  securityEmailText,
  type SecurityEmailTemplate,
} from './email-content.js';
import type { EmailAdapter } from './email.js';
import { BackgroundJobFailure } from './background-job-failure.js';

const templates: SecurityEmailTemplate[] = [
  'verify-email',
  'reset-password',
  'login-otp',
  'workspace-invitation',
  'project-invitation',
];

export async function sendSecurityEmail(
  manager: EntityManager,
  payload: Record<string, unknown>,
  eventId: string,
  email: EmailAdapter,
): Promise<void> {
  if (
    typeof payload.to !== 'string' ||
    typeof payload.encryptedToken !== 'string' ||
    !templates.includes(payload.template as SecurityEmailTemplate)
  )
    throw new BackgroundJobFailure('INVALID_PAYLOAD', true);
  const template = payload.template as SecurityEmailTemplate;
  const token = decryptDeliverySecret(
    payload.encryptedToken,
    readEnvironment().jwtSecret,
  );
  if (!(await securityEmailCurrent(manager, payload, template, token))) return;
  await email.send(
    {
      to: payload.to,
      subject: emailSubject(template),
      text: securityEmailText(template, token, readEnvironment().webOrigin),
    },
    eventId,
  );
}

async function securityEmailCurrent(
  manager: EntityManager,
  payload: Record<string, unknown>,
  template: SecurityEmailTemplate,
  token: string,
): Promise<boolean> {
  if (
    template === 'workspace-invitation' ||
    template === 'project-invitation'
  ) {
    const table =
      template === 'workspace-invitation'
        ? 'workspace_invites'
        : 'project_invites';
    const joins =
      template === 'workspace-invitation'
        ? 'join workspaces_uuid_rows w on w.id=i.workspace_id and w.archived_at is null'
        : 'join projects_uuid_rows p on p.id=i.project_id and p.archived_at is null join workspaces_uuid_rows w on w.id=p.workspace_id and w.archived_at is null';
    return (
      (
        await queryRows(
          manager,
          `select i.id from ${table}_uuid_rows i ${joins} left join users_uuid_rows u on u.id=i.intended_user_id and u.disabled_at is null
  where i.id=$1 and i.email=$2 and i.token_hash=$3 and i.status='PENDING' and i.expires_at>now() and (i.intended_user_id is null or u.email=i.email)`,
          [payload.invitationId, payload.to, hashToken(token)],
        )
      ).length > 0
    );
  }
  if (typeof payload.userId !== 'string') return false;
  const user = (
    await queryRows<{
      id: string;
      email: string;
      verification_token_hash: string | null;
      verification_expires_at: Date | null;
      reset_token_hash: string | null;
      reset_expires_at: Date | null;
      two_factor_enabled: boolean;
    }>(
      manager,
      'select * from users_uuid_rows where id=$1 and disabled_at is null',
      [payload.userId],
    )
  )[0];
  if (!user || user.email !== payload.to) return false;
  if (template === 'verify-email')
    return (
      user.verification_token_hash === hashToken(token) &&
      Boolean(
        user.verification_expires_at &&
        user.verification_expires_at > new Date(),
      )
    );
  if (template === 'reset-password')
    return (
      user.reset_token_hash === hashToken(token) &&
      Boolean(user.reset_expires_at && user.reset_expires_at > new Date())
    );
  if (!user.two_factor_enabled || typeof payload.sessionId !== 'string')
    return false;
  return (
    (
      await queryRows(
        manager,
        `select id from user_sessions_uuid_rows where id=$1 and user_id=$2 and revoked_at is null and expires_at>now() and refresh_token_hash=$3`,
        [
          payload.sessionId,
          user.id,
          `otp:${hashToken(`${payload.sessionId}:${token}`)}`,
        ],
      )
    ).length > 0
  );
}
