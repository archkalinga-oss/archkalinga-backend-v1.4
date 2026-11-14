import { createHash } from 'node:crypto';
import { DomainError } from '../../../common/errors/domain-error.js';
import type { ChecklistDependencyInputDto } from '../../dtos/tasks/task-submission.dto.js';
import type { ITaskDocumentSourceReference } from '../../interfaces/task-document-source-reference.interface.js';
import type { ITaskFormLimits } from '../../interfaces/task-form-limits.interface.js';
import type { ITaskUploadFile } from '../../interfaces/task-upload-file.interface.js';

export function validateDocumentSources(
  documents: (ITaskDocumentSourceReference & { fileKey?: string })[],
) {
  for (const document of documents) {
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
}

export function validateChecklistDependencies(
  ids: ReadonlySet<string | undefined>,
  dependencies: ChecklistDependencyInputDto[],
) {
  const edges = new Set<string>();
  const graph = new Map<string, string[]>();
  for (const edge of dependencies) {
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
  for (const id of ids) if (id !== undefined) visit(id);
}

export function validateSubmissionFiles(
  documents: (ITaskDocumentSourceReference & { fileKey?: string })[],
  files: ITaskUploadFile[],
  limits: ITaskFormLimits,
) {
  const requested = documents.flatMap((doc) =>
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
