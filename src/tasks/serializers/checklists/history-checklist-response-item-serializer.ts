// Explicit public allowlist for ChecklistController_history.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import { HistoryChecklistResponseItemEvidenceItemSerializer } from './history-checklist-response-item-evidence-item-serializer.js';
import { HistoryChecklistResponseItemNotesItemSerializer } from './history-checklist-response-item-notes-item-serializer.js';
import { HistoryChecklistResponseItemEvidencePageSerializer } from './history-checklist-response-item-evidence-page-serializer.js';

@Exclude()
export class HistoryChecklistResponseItemSerializer extends PublicIdentitySerializer {
  @Expose()
  checklistItemId!: string;

  @Expose()
  @Type(() => HistoryChecklistResponseItemEvidenceItemSerializer)
  evidence!: Array<HistoryChecklistResponseItemEvidenceItemSerializer>;

  @Expose()
  @Type(() => HistoryChecklistResponseItemNotesItemSerializer)
  notes!: Array<HistoryChecklistResponseItemNotesItemSerializer>;

  @Expose()
  projectId!: string;

  @Expose()
  attemptNumber!: number;

  @Expose()
  submittedByUserId!: string;

  @Expose()
  note!: null | string;

  @Expose()
  outcome!: string;

  @Expose()
  decidedByUserId!: null | string;

  @Expose()
  decidedAt!: null | string;

  @Expose()
  decisionReason!: null | string;

  @Expose()
  createdAt!: string;

  @Expose()
  @Type(() => HistoryChecklistResponseItemEvidencePageSerializer)
  evidencePage!: HistoryChecklistResponseItemEvidencePageSerializer;

  @Expose()
  @Type(() => HistoryChecklistResponseItemEvidencePageSerializer)
  notesPage!: HistoryChecklistResponseItemEvidencePageSerializer;
}
