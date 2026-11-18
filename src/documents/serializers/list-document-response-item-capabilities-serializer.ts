// Explicit public allowlist for DocumentsController_list.items.properties.capabilities; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ListDocumentResponseItemCapabilitiesEditDefinitionSerializer } from './list-document-response-item-capabilities-edit-definition-serializer.js';

@Exclude()
export class ListDocumentResponseItemCapabilitiesSerializer {
  @Expose()
  @Type(() => ListDocumentResponseItemCapabilitiesEditDefinitionSerializer)
  editDefinition!: ListDocumentResponseItemCapabilitiesEditDefinitionSerializer;

  @Expose()
  @Type(() => ListDocumentResponseItemCapabilitiesEditDefinitionSerializer)
  upload!: ListDocumentResponseItemCapabilitiesEditDefinitionSerializer;

  @Expose()
  @Type(() => ListDocumentResponseItemCapabilitiesEditDefinitionSerializer)
  pinOutput!: ListDocumentResponseItemCapabilitiesEditDefinitionSerializer;

  @Expose()
  @Type(() => ListDocumentResponseItemCapabilitiesEditDefinitionSerializer)
  removeDefinition!: ListDocumentResponseItemCapabilitiesEditDefinitionSerializer;
}
