import type { EntityManager } from 'typeorm';
import { DomainError } from '../../common/errors/domain-error.js';
import {
  requireExecutableDocument,
  type documentAccess,
} from './document-access.js';

/** Hints reuse the executable-document guard; writes still authorize independently. */
export async function documentCapabilities(
  manager: EntityManager,
  access: Awaited<ReturnType<typeof documentAccess>>,
  executionReasons = new Map<string, Promise<string | null>>(),
) {
  const owner = access.document.checklistEntry?.id ?? 'task';
  if (!executionReasons.has(owner))
    executionReasons.set(owner, executableReason(manager, access));
  const reason = access.document.deletedAt
    ? 'DOCUMENT_UNAVAILABLE'
    : ((await executionReasons.get(owner)) ?? null);
  const hint = (authorized: boolean, denied: string) => ({
    allowed: authorized && reason === null,
    reason: authorized ? reason : denied,
  });
  return {
    editDefinition: hint(access.canManage, 'TASK_MANAGER_REQUIRED'),
    upload: hint(
      access.document.kind === 'DELIVERABLE'
        ? access.isAssignee
        : access.canManage,
      'DOCUMENT_UPLOAD_FORBIDDEN',
    ),
    pinOutput: hint(
      access.canManage && access.document.kind === 'STARTER',
      'STARTER_MANAGER_REQUIRED',
    ),
    removeDefinition: hint(access.canManage, 'TASK_MANAGER_REQUIRED'),
  };
}

async function executableReason(
  manager: EntityManager,
  access: Awaited<ReturnType<typeof documentAccess>>,
): Promise<string | null> {
  try {
    await requireExecutableDocument(manager, access.document);
    return null;
  } catch (error) {
    if (!(error instanceof DomainError) || error.status >= 500) throw error;
    return error.code;
  }
}
