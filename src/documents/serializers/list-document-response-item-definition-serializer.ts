// Explicit public allowlist for DocumentsController_list.items.properties.definition; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';
import type { JsonValue } from '../../database/interfaces/json-value.js';

@Exclude()
export class ListDocumentResponseItemDefinitionSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

  @Expose()
  documentId!: string;

  @Expose()
  revisionNumber!: number;

  @Expose()
  name!: string;

  @Expose()
  description!: string;

  @Expose()
  metadata!: JsonValue;

  @Expose()
  authorUserId!: string;

  @Expose()
  createdAt!: string;
}
