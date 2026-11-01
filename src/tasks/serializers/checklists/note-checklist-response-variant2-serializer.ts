// Explicit public allowlist for ChecklistController_note.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class NoteChecklistResponseVariant2Serializer extends PublicIdentitySerializer {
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
