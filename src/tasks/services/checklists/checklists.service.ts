import { lockActorAndProject } from '../shared/lock-actor-and-project.js';
import { applyChecklistAction } from './apply-checklist-action.js';
import { saveReviewNote } from './save-review-note.js';
import { updateChecklistEntry } from './update-checklist-entry.js';

import { Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { DomainError } from '../../../common/errors/domain-error.js';
import type {
  ReviewNoteDto,
  UpdateChecklistEntryDto,
} from '../../dtos/checklists/update-checklist-entry.dto.js';
import {
  listChecklistSubmissions,
  submissionHistory,
} from '../../queries/checklists/submission-history.js';

import type { ChecklistActionDto } from '../../dtos/checklists/checklist-action.dto.js';
import type {
  ChecklistSubmissionListDto,
  SubmissionHistoryListDto,
} from '../../dtos/checklists/checklist-history.dto.js';

@Injectable()
export class ChecklistsService {
  constructor(private readonly database: Database) {}

  applyChecklistAction(
    projectId: string,
    entryId: string,
    userId: string,
    checklistActionDto: ChecklistActionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      if (
        checklistActionDto.action === 'REOPEN' &&
        !checklistActionDto.note?.trim()
      )
        throw new DomainError('REOPEN_REASON_REQUIRED', 400);
      return applyChecklistAction(
        manager,
        projectId,
        entryId,
        userId,
        checklistActionDto,
      );
    });
  }

  updateChecklistEntry(
    projectId: string,
    entryId: string,
    userId: string,
    updateChecklistEntryDto: UpdateChecklistEntryDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return updateChecklistEntry(
        manager,
        projectId,
        entryId,
        userId,
        updateChecklistEntryDto,
      );
    });
  }

  saveReviewNote(
    projectId: string,
    entryId: string,
    userId: string,
    reviewNoteDto: ReviewNoteDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return saveReviewNote(manager, projectId, entryId, userId, reviewNoteDto);
    });
  }

  submissionHistory(
    projectId: string,
    entryId: string,
    submissionId: string,
    kind: string,
    userId: string,
    page: SubmissionHistoryListDto,
  ) {
    return this.database.transaction((manager) =>
      submissionHistory(
        manager,
        projectId,
        entryId,
        submissionId,
        kind,
        userId,
        page,
      ),
    );
  }

  listChecklistSubmissions(
    projectId: string,
    entryId: string,
    userId: string,
    page: ChecklistSubmissionListDto,
  ) {
    return this.database.transaction((manager) =>
      listChecklistSubmissions(manager, projectId, entryId, userId, page),
    );
  }
}
