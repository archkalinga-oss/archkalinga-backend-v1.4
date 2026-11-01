import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import type { AuthenticatedRequest } from '../../../users/interfaces/authenticated-request.js';
import { DomainError } from '../../../common/errors/domain-error.js';
import { TaskSubmissionDto } from '../../dtos/creation/task-submission.dto.js';
import { TaskSubmissionService } from '../../services/creation/task-submission.service.js';
import { taskSubmissionLimits } from '../../services/creation/task-submission-limits.js';

@Controller('projects/:projectId/task-submissions')
@UseGuards(SessionGuard)
export class TaskCreationController {
  constructor(
    @Inject(TaskSubmissionService)
    private readonly service: TaskSubmissionService,
  ) {}

  @ApiOperation({ operationId: 'TaskCreationController_createTask' })
  @Post()
  @UseInterceptors(
    AnyFilesInterceptor({
      limits: {
        files: 25,
        fileSize: 10 * 1024 * 1024,
        fieldSize: 2 * 1024 * 1024,
        fields: 1,
      },
    }),
  )
  async createTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() request: AuthenticatedRequest,
    @Body(
      new ValidationPipe({ validateCustomDecorators: false, transform: false }),
    )
    body: unknown,
    @UploadedFiles()
    files: {
      fieldname: string;
      originalname: string;
      mimetype: string;
      buffer: Buffer;
    }[] = [],
  ) {
    let payload: unknown = body;
    if (request.is('multipart/form-data')) {
      if (
        typeof body !== 'object' ||
        body === null ||
        Array.isArray(body) ||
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
    if (
      typeof payload !== 'object' ||
      payload === null ||
      Array.isArray(payload)
    )
      throw new DomainError('VALIDATION_FAILED', 400);
    const input = plainToInstance(TaskSubmissionDto, payload);
    const errors = await validate(input, {
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
    });
    if (errors.length) throw new DomainError('VALIDATION_FAILED', 400);
    return this.service.createTask(
      projectId,
      request.userId,
      input,
      files.map((file) => ({
        fileKey: file.fieldname,
        name: file.originalname,
        contentType: file.mimetype,
        bytes: file.buffer,
      })),
    );
  }
}
