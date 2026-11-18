// Explicit public allowlist for DocumentsController_list.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ListDocumentResponseItemDocumentSerializer } from './list-document-response-item-document-serializer.js';
import { ListDocumentResponseItemDefinitionSerializer } from './list-document-response-item-definition-serializer.js';
import { ListDocumentResponseItemLatestFileSerializer } from './list-document-response-item-latest-file-serializer.js';
import { ListDocumentResponseItemCapabilitiesSerializer } from './list-document-response-item-capabilities-serializer.js';

@Exclude()
export class ListDocumentResponseItemSerializer {
  @Expose()
  @Type(() => ListDocumentResponseItemDocumentSerializer)
  document!: ListDocumentResponseItemDocumentSerializer;

  @Expose()
  @Type(() => ListDocumentResponseItemDefinitionSerializer)
  definition!: ListDocumentResponseItemDefinitionSerializer;

  @Expose()
  @Type(() => ListDocumentResponseItemLatestFileSerializer)
  latestFile!: null | ListDocumentResponseItemLatestFileSerializer;

  @Expose()
  @Type(() => ListDocumentResponseItemCapabilitiesSerializer)
  capabilities!: ListDocumentResponseItemCapabilitiesSerializer;
}
