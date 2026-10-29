// Explicit public allowlist for DocumentsController_define; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class DefineDocumentResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  currentRevisionId!: string;

  @Expose()
  checklistItemId!: null | string;

  @Expose()
  projectId!: string;

  @Expose()
  taskId!: string;

  @Expose()
  createdByUserId!: string;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;

  @Expose()
  deletedAt!: null | string;

  @Expose()
  kind!: string;

  @Expose()
  sourceDocumentId!: null | string;
}
