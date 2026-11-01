// Explicit public allowlist for ChecklistController_history.items.properties.notes.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class HistoryChecklistResponseItemNotesItemSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

  @Expose()
  submissionId!: string;

  @Expose()
  noteId!: string;

  @Expose()
  revisionNumber!: number;

  @Expose()
  authorUserId!: string;

  @Expose()
  body!: string;

  @Expose()
  deleted!: boolean;

  @Expose()
  createdAt!: string;
}
