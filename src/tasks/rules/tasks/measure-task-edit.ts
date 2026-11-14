import type { EditTaskSubmissionDto } from '../../dtos/tasks/edit-task-submission.dto.js';

/** Preserve the existing byte-limit boundary without turning an edit into a creation DTO.
 * Only byte counts escape this helper; these defaults never become requested writes. */
export function measureTaskEdit(
  editTaskSubmissionDto: EditTaskSubmissionDto,
): number {
  let taskBytes = bytes({
    description: '',
    parentTaskId: null,
    assigneeMembershipIds: [],
    ...editTaskSubmissionDto.task,
  });
  // The former validation-only title occupied 11 JSON bytes, including quotes.
  if (editTaskSubmissionDto.task?.title === undefined)
    taskBytes += fieldBytes('title', 11) + 1;
  const checklistBytes =
    editTaskSubmissionDto.checklists === undefined
      ? [
          ...new Set(
            (editTaskSubmissionDto.dependencies ?? []).flatMap((edge) => [
              edge.predecessor,
              edge.successor,
            ]),
          ),
        ].map(
          (localId) =>
            bytes({ localId, description: '', deliverables: [] }) +
            fieldBytes('title', bytes(localId)) +
            1,
        )
      : editTaskSubmissionDto.checklists.map((item) =>
          bytes({
            description: '',
            ...item,
            localId: item.localId ?? item.id,
            deliverables: (item.deliverables ?? []).map((document) => ({
              description: '',
              ...document,
            })),
          }),
        );
  return objectBytes([
    ['idempotencyKey', bytes(editTaskSubmissionDto.idempotencyKey)],
    ['task', taskBytes],
    ['checklists', arrayBytes(checklistBytes)],
    [
      'starterDocuments',
      bytes(
        (editTaskSubmissionDto.starterDocuments ?? [])
          .filter((document) => document.mode !== undefined)
          .map((document) => ({ description: '', ...document })),
      ),
    ],
    [
      'dependencies',
      bytes(
        (editTaskSubmissionDto.dependencies ?? []).map((edge) => ({
          lagDays: 0,
          ...edge,
        })),
      ),
    ],
    [
      'taskDependencies',
      bytes(
        (editTaskSubmissionDto.taskDependencies ?? []).map((edge) => ({
          lagDays: 0,
          ...edge,
        })),
      ),
    ],
  ]);
}

function bytes(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value));
}

function fieldBytes(name: string, valueBytes: number): number {
  return bytes(name) + 1 + valueBytes;
}

function objectBytes(fields: [string, number][]): number {
  return (
    2 +
    fields.reduce((sum, [name, size]) => sum + fieldBytes(name, size), 0) +
    Math.max(0, fields.length - 1)
  );
}

function arrayBytes(items: number[]): number {
  return (
    2 +
    items.reduce((sum, size) => sum + size, 0) +
    Math.max(0, items.length - 1)
  );
}
