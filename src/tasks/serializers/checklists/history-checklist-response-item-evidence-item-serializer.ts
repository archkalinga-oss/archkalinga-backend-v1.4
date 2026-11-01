// Explicit public allowlist for ChecklistController_history.items.properties.evidence.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class HistoryChecklistResponseItemEvidenceItemSerializer extends PublicIdentitySerializer {
  @Expose()
  fileAvailable!: boolean;

  @Expose()
  projectId!: string;

  @Expose()
  submissionId!: string;

  @Expose()
  documentId!: string;

  @Expose()
  attachmentId!: null | string;

  @Expose()
  definitionRevisionId!: string;

  @Expose()
  displayName!: string;

  @Expose()
  fileName!: null | string;

  @Expose()
  createdAt!: string;
}
