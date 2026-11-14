import type { ILegacyTaskCreationInput } from '../../interfaces/legacy-task-creation-input.interface.js';

/**
 * Builds the request snapshot used for idempotency comparisons.
 * Receives already-resolved assignee user UUIDs.
 */
export function buildLegacyTaskRetryPayload(
  input: ILegacyTaskCreationInput,
  userIds: readonly string[],
) {
  const {
    assignedMembers: _assignedMembers,
    assigneeMembershipIds: _membershipIds,
    ...fields
  } = input;

  return {
    ...fields,
    parentTaskId: input.parentTaskId ?? null,
    description: input.description ?? '',
    assigneeUserIds: [...userIds],
    checklist: (input.checklist ?? []).map((entry) => ({
      ...entry,
      description: 'description' in entry ? (entry.description ?? '') : '',
    })),
  };
}
