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
import { ApiOperation } from '@nestjs/swagger';
import { SessionGuard } from '../../../users/guards/session.guard.js';
import { ChecklistActionDto } from '../../dtos/checklists/checklist-action.dto.js';
import {
  ChecklistSubmissionListDto,
  SubmissionHistoryListDto,
} from '../../dtos/checklists/checklist-history.dto.js';
import {
  ReviewNoteDto,
  UpdateChecklistEntryDto,
} from '../../dtos/checklists/update-checklist-entry.dto.js';
import { ChecklistsService } from '../../services/checklists/checklists.service.js';

@Controller('projects/:projectId/checklist/:itemId')
@UseGuards(SessionGuard)
export class ChecklistsController {
  constructor(private readonly checklistsService: ChecklistsService) {}

  @ApiOperation({ operationId: 'ChecklistController_edit' })
  @Patch()
  updateChecklistEntry(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('itemId', ParseUUIDPipe) entryId: string,
    @Req() request: { userId: string },
    @Body() updateChecklistEntryDto: UpdateChecklistEntryDto,
  ) {
    return this.checklistsService.updateChecklistEntry(
      projectId,
      entryId,
      request.userId,
      updateChecklistEntryDto,
    );
  }

  @ApiOperation({ operationId: 'ChecklistController_note' })
  @Post('review-notes')
  saveReviewNote(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('itemId', ParseUUIDPipe) entryId: string,
    @Req() request: { userId: string },
    @Body() reviewNoteDto: ReviewNoteDto,
  ) {
    return this.checklistsService.saveReviewNote(
      projectId,
      entryId,
      request.userId,
      reviewNoteDto,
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
    return this.checklistsService.submissionHistory(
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
    @Body() checklistActionDto: ChecklistActionDto,
  ) {
    return this.checklistsService.applyChecklistAction(
      projectId,
      entryId,
      request.userId,
      checklistActionDto,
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
    return this.checklistsService.listChecklistSubmissions(
      projectId,
      entryId,
      request.userId,
      page,
    );
  }
}
