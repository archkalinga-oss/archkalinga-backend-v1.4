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
import { SessionGuard } from '../../../users/guards/session.guard.js';
import type { AuthenticatedRequest } from '../../../users/interfaces/authenticated-request.js';
import { TaskSubmissionService } from '../../services/creation/task-submission.service.js';
import { taskSubmissionPayload } from './task-submission-payload.js';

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
    const input = await taskSubmissionPayload(
      body,
      Boolean(request.is('multipart/form-data')),
    );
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
