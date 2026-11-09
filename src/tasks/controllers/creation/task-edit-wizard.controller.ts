import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Get,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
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
export class TaskEditWizardController {
  constructor(private readonly service: TaskSubmissionService) {}

  @ApiOperation({ operationId: 'TaskEditWizardController_getTaskForm' })
  @Get(':taskId')
  getTaskForm(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.getTaskForm(projectId, taskId, request.userId);
  }

  @ApiOperation({ operationId: 'TaskEditWizardController_editTask' })
  @Patch(':taskId')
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
  async editTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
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
      true,
    );
    return this.service.editTask(
      projectId,
      taskId,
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
