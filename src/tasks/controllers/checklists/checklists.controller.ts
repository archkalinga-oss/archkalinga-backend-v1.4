import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  UpdateChecklistEntryDto,
  ReviewNoteDto,
} from '../../dtos/checklists/update-checklist-entry.dto.js';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import { ChecklistsService } from '../../services/checklists/checklists.service.js';
import { ChecklistActionDto } from '../../dtos/checklists/checklist-action.dto.js';
import {
  ChecklistSubmissionListDto,
  SubmissionHistoryListDto,
} from '../../dtos/checklists/checklist-history.dto.js';

@Controller('projects/:projectId/checklist/:itemId')
@UseGuards(SessionGuard)
export class ChecklistsController {
  constructor(private readonly service: ChecklistsService) {}

  @ApiOperation({ operationId: 'ChecklistController_edit' })
  @Patch()
  updateChecklistEntry(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('itemId', ParseUUIDPipe) entryId: string,
    @Req() request: { userId: string },
    @Body() input: UpdateChecklistEntryDto,
  ) {
    return this.service.updateChecklistEntry(
      projectId,
      entryId,
      request.userId,
      input,
    );
  }

  @ApiOperation({ operationId: 'ChecklistController_note' })
  @Post('review-notes')
  saveReviewNote(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('itemId', ParseUUIDPipe) entryId: string,
    @Req() request: { userId: string },
    @Body() input: ReviewNoteDto,
  ) {
    return this.service.saveReviewNote(
      projectId,
      entryId,
      request.userId,
      input,
    );
  }

  @ApiOperation({ operationId: 'ChecklistController_historyPage' })
  @Get('history/:submissionId/:kind')
  submissionHistory(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('itemId', ParseUUIDPipe) entryId: string,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Param('kind') kind: string,
    @Req() request: { userId: string },
    @Query() page: SubmissionHistoryListDto,
  ) {
    return this.service.submissionHistory(
      projectId,
      entryId,
      submissionId,
      kind,
      request.userId,
      page,
    );
  }

  @ApiOperation({ operationId: 'WorkController_workflow' })
  @Post('commands')
  applyChecklistAction(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('itemId', ParseUUIDPipe) entryId: string,
    @Req() request: { userId: string },
    @Body() input: ChecklistActionDto,
  ) {
    return this.service.applyChecklistAction(
      projectId,
      entryId,
      request.userId,
      input,
    );
  }

  @ApiOperation({ operationId: 'ChecklistController_history' })
  @Get('history')
  listChecklistSubmissions(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('itemId', ParseUUIDPipe) entryId: string,
    @Req() request: { userId: string },
    @Query() page: ChecklistSubmissionListDto,
  ) {
    return this.service.listChecklistSubmissions(
      projectId,
      entryId,
      request.userId,
      page,
    );
  }
}
