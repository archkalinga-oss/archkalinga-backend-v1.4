import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainError } from '../../../common/errors/domain-error.js';
import { TaskSubmissionDto } from '../../dtos/creation/task-submission.dto.js';
import { EditTaskSubmissionDto } from '../../dtos/updates/edit-task-submission.dto.js';
import { taskSubmissionLimits } from '../../services/creation/task-submission-limits.js';

/** Remove DTO initializers on edit wherever the caller omitted the field. */
function preserveOmissions(instance: unknown, source: unknown): void {
  if (
    typeof instance !== 'object' ||
    instance === null ||
    typeof source !== 'object' ||
    source === null
  )
    return;
  for (const key of Object.keys(instance)) {
    if (!(key in source)) Reflect.deleteProperty(instance, key);
    else
      preserveOmissions(Reflect.get(instance, key), Reflect.get(source, key));
  }
}

export async function taskSubmissionPayload(
  body: unknown,
  multipart: boolean,
  edit: true,
): Promise<EditTaskSubmissionDto>;

export async function taskSubmissionPayload(
  body: unknown,
  multipart: boolean,
  edit?: false,
): Promise<TaskSubmissionDto>;

export async function taskSubmissionPayload(
  body: unknown,
  multipart: boolean,
  edit = false,
) {
  let payload = body;
  if (multipart) {
    if (
      typeof body !== 'object' ||
      body === null ||
      !('payload' in body) ||
      typeof body.payload !== 'string' ||
      Object.keys(body).length !== 1
    )
      throw new DomainError('INVALID_TASK_SUBMISSION_PART', 400);
    if (
      Buffer.byteLength(body.payload) >
      taskSubmissionLimits().TASK_SUBMISSION_MAX_JSON_BYTES
    )
      throw new DomainError('TASK_SUBMISSION_TOO_LARGE', 413);
    try {
      payload = JSON.parse(body.payload);
    } catch {
      throw new DomainError('INVALID_TASK_SUBMISSION_JSON', 400);
    }
  }
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload))
    throw new DomainError('VALIDATION_FAILED', 400);
  if (
    'task' in payload &&
    typeof payload.task === 'object' &&
    payload.task !== null &&
    'assigneeUserIds' in payload.task &&
    'assigneeMembershipIds' in payload.task
  )
    throw new DomainError('AMBIGUOUS_ASSIGNEES', 400);
  const input = edit
    ? plainToInstance(EditTaskSubmissionDto, payload)
    : plainToInstance(TaskSubmissionDto, payload);
  const errors = await validate(input, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });
  if (errors.length) throw new DomainError('VALIDATION_FAILED', 400);
  if (edit) preserveOmissions(input, payload);
  return input;
}
