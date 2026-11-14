import {
  Body,
  Controller,
  Get,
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
import { ApiOperation } from '@nestjs/swagger';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import type { AuthenticatedRequest } from '../../../users/interfaces/authenticated-request.js';
import { TaskFormService } from '../../services/tasks/task-form.service.js';
import { TaskUpdateService } from '../../services/tasks/task-update.service.js';
import { readTaskEditPayload } from '../shared/task-form-payload.js';

@Controller('projects/:projectId/task-submissions')
@UseGuards(SessionGuard)
export class TaskEditWizardController {
  constructor(
    private readonly taskUpdateService: TaskUpdateService,
    private readonly taskFormService: TaskFormService,
  ) {}

  @ApiOperation({ operationId: 'TaskEditWizardController_getTaskForm' })
  @Get(':taskId')
  getTaskForm(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.taskFormService.getTaskForm(projectId, taskId, request.userId);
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
    const input = await readTaskEditPayload(
      body,
      Boolean(request.is('multipart/form-data')),
    );
    return this.taskUpdateService.editTask(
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
