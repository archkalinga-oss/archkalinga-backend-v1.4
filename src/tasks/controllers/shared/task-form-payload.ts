import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainError } from '../../../common/errors/domain-error.js';
import { EditTaskSubmissionDto } from '../../dtos/tasks/edit-task-submission.dto.js';
import { TaskSubmissionDto } from '../../dtos/tasks/task-submission.dto.js';
import { readTaskSubmissionLimits } from '../../services/shared/read-task-submission-limits.js';

export async function readTaskCreationPayload(
  body: unknown,
  multipart: boolean,
): Promise<TaskSubmissionDto> {
  const input = plainToInstance(
    TaskSubmissionDto,
    readTaskPayload(body, multipart),
  );
  await validateTaskPayload(input);
  return input;
}

export async function readTaskEditPayload(
  body: unknown,
  multipart: boolean,
): Promise<EditTaskSubmissionDto> {
  const input = plainToInstance(
    EditTaskSubmissionDto,
    readTaskPayload(body, multipart),
  );
  await validateTaskPayload(input);
  return input;
}

function readTaskPayload(body: unknown, multipart: boolean) {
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
      readTaskSubmissionLimits().TASK_SUBMISSION_MAX_JSON_BYTES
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
  return payload;
}

async function validateTaskPayload(input: object): Promise<void> {
  const errors = await validate(input, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });
  if (errors.length) throw new DomainError('VALIDATION_FAILED', 400);
}
