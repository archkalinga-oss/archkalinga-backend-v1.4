import {
  assertScheduleDuration,
  assertDependencyLag,
} from './schedule-numbers.js';
import { assertBranchChecklist } from './branch-checklist.js';
import { createHash } from 'node:crypto';
import { DomainError } from '../../common/errors/domain-error.js';
import type { TaskSubmissionInput } from '../dtos/creation/task-submission.dto.js';
import type { TaskSubmissionFile } from '../interfaces/task-submission-file.js';
import type { TaskSubmissionLimits } from '../interfaces/task-submission-limits.js';

/** Validate local graph before taking a project lock or uploading bytes. CPM revalidates the resolved global graph. */
export function validateTaskSubmission(
  input: TaskSubmissionInput,
  files: TaskSubmissionFile[],
  limits: TaskSubmissionLimits,
) {
  if (
    input.checklists.length > limits.TASK_SUBMISSION_MAX_CHECKLISTS ||
    files.length > limits.TASK_SUBMISSION_MAX_FILES ||
    Buffer.byteLength(JSON.stringify(input)) >
      limits.TASK_SUBMISSION_MAX_JSON_BYTES
  )
    throw new DomainError('TASK_SUBMISSION_TOO_LARGE', 413);
  for (const item of [input.task, ...input.checklists])
    if (item.durationDays !== undefined)
      assertScheduleDuration(item.durationDays);
  for (const edge of [...input.dependencies, ...input.taskDependencies])
    assertDependencyLag(edge.lagDays);
  for (const document of input.starterDocuments) {
    if (
      (document.mode === 'UPLOAD' && !document.fileKey) ||
      (document.mode === 'FROM_DELIVERABLE' && !document.sourceAttachmentId)
    )
      throw new DomainError('INVALID_DOCUMENT_SOURCE', 400);
    if (
      document.mode === 'UPLOAD' &&
      (document.sourceAttachmentId !== undefined ||
        document.sourceTaskId !== undefined ||
        document.sourceDocumentId !== undefined)
    )
      throw new DomainError('INVALID_DOCUMENT_SOURCE', 400);
    if (document.mode === 'FROM_DELIVERABLE' && document.fileKey !== undefined)
      throw new DomainError('INVALID_DOCUMENT_SOURCE', 400);
  }
  const ids = new Set(input.checklists.map((entry) => entry.localId));
  if (ids.size !== input.checklists.length)
    throw new DomainError('DUPLICATE_LOCAL_ID', 400);
  if (input.branchFrom) {
    assertBranchChecklist(input.checklists);
    if (input.task.parentTaskId)
      throw new DomainError('INVALID_BRANCH_TASK_SUBMISSION', 400);
  }
  const edges = new Set<string>();
  const graph = new Map<string, string[]>();
  for (const edge of input.dependencies) {
    if (!ids.has(edge.predecessor) || !ids.has(edge.successor))
      throw new DomainError('UNKNOWN_LOCAL_ID', 400);
    if (edge.predecessor === edge.successor)
      throw new DomainError('SELF_DEPENDENCY', 400);
    const key = `${edge.predecessor}:${edge.successor}:${edge.type}`;
    if (edges.has(key)) throw new DomainError('DUPLICATE_DEPENDENCY', 400);
    edges.add(key);
    graph.set(edge.predecessor, [
      ...(graph.get(edge.predecessor) ?? []),
      edge.successor,
    ]);
  }
  const visiting = new Set<string>(),
    visited = new Set<string>();
  function visit(id: string): void {
    if (visiting.has(id)) throw new DomainError('DEPENDENCY_CYCLE', 400);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const next of graph.get(id) ?? []) visit(next);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of ids) visit(id);
  const requested = input.starterDocuments.flatMap((doc) =>
    doc.mode === 'UPLOAD' && doc.fileKey ? [doc.fileKey] : [],
  );
  if (
    new Set(requested).size !== requested.length ||
    new Set(files.map((file) => file.fileKey)).size !== files.length
  )
    throw new DomainError('DUPLICATE_FILE_KEY', 400);
  if (
    requested.length !== files.length ||
    files.some((file) => !requested.includes(file.fileKey))
  )
    throw new DomainError('FILE_PART_MISMATCH', 400);
  for (const file of files) {
    if (!file.bytes.length) throw new DomainError('EMPTY_FILE', 400);
    if (file.bytes.length > limits.TASK_SUBMISSION_MAX_FILE_BYTES)
      throw new DomainError('FILE_TOO_LARGE', 413);
  }
  return files
    .map((file) => ({
      fileKey: file.fileKey,
      name: file.name,
      contentType: file.contentType,
      byteSize: file.bytes.length,
      sha256: createHash('sha256').update(file.bytes).digest('hex'),
    }))
    .sort((a, b) => a.fileKey.localeCompare(b.fileKey));
}
