import { lockActorAndProject } from '../../helpers/transactions/lock-actor-and-project.js';
import type { ChecklistActionsOperations } from '../../interfaces/providers/checklist-actions.js';
import type { ChecklistReviewsOperations } from '../../interfaces/providers/checklist-reviews.js';
import type { ChecklistUpdatesOperations } from '../../interfaces/providers/checklist-updates.js';
import { CHECKLIST_ACTIONS } from '../../providers/checklists/checklist-actions.provider.js';
import { CHECKLIST_REVIEWS } from '../../providers/checklists/checklist-reviews.provider.js';
import { CHECKLIST_UPDATES } from '../../providers/checklists/checklist-updates.provider.js';

import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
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
  constructor(
    private readonly database: Database,
    @Inject(CHECKLIST_UPDATES)
    private readonly checklistUpdates: ChecklistUpdatesOperations,
    @Inject(CHECKLIST_REVIEWS)
    private readonly checklistReviews: ChecklistReviewsOperations,
    @Inject(CHECKLIST_ACTIONS)
    private readonly checklistActions: ChecklistActionsOperations,
  ) {}

  applyChecklistAction(
    projectId: string,
    entryId: string,
    userId: string,
    input: ChecklistActionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return this.checklistActions.applyChecklistAction(
        manager,
        projectId,
        entryId,
        userId,
        input,
      );
    });
  }

  updateChecklistEntry(
    projectId: string,
    entryId: string,
    userId: string,
    input: UpdateChecklistEntryDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return this.checklistUpdates.updateChecklistEntry(
        manager,
        projectId,
        entryId,
        userId,
        input,
      );
    });
  }

  saveReviewNote(
    projectId: string,
    entryId: string,
    userId: string,
    input: ReviewNoteDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return this.checklistReviews.saveReviewNote(
        manager,
        projectId,
        entryId,
        userId,
        input,
      );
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
