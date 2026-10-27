import { lockIdentity } from "../../database/locks.js";
import { updateChecklistEntry } from "./update-checklist-entry.js";
import { saveReviewNote } from "./save-review-note.js";
import {
  submissionHistory,
  listChecklistSubmissions,
} from "../queries/submission-history.js";
import type {
  UpdateChecklistEntryDto,
  ReviewNoteDto,
} from "../dtos/update-checklist-entry.dto.js";
import { Injectable } from "@nestjs/common";
import { Database } from "../../database/database.js";
import { lockProject } from "../../database/query.js";
import { applyChecklistAction } from "../workflows/apply-checklist-action.js";
import type { ChecklistActionDto } from "../dtos/checklist-action.dto.js";
import type {
  ChecklistSubmissionListDto,
  SubmissionHistoryListDto,
} from "../dtos/checklist-history.dto.js";

@Injectable()
export class ChecklistsService {
  constructor(private readonly database: Database) {}

  applyChecklistAction(
    projectId: string,
    entryId: string,
    userId: string,
    input: ChecklistActionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return applyChecklistAction(manager, projectId, entryId, userId, input);
    });
  }

  updateChecklistEntry(
    projectId: string,
    entryId: string,
    userId: string,
    input: UpdateChecklistEntryDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return updateChecklistEntry(manager, projectId, entryId, userId, input);
    });
  }

  saveReviewNote(
    projectId: string,
    entryId: string,
    userId: string,
    input: ReviewNoteDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      return saveReviewNote(manager, projectId, entryId, userId, input);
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
