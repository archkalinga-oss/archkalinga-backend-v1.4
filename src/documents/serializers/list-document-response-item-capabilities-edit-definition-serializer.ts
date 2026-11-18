// Explicit public allowlist for DocumentsController_list.items.properties.capabilities.properties.editDefinition; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ListDocumentResponseItemCapabilitiesEditDefinitionSerializer {
  @Expose()
  allowed!: boolean;

  @Expose()
  reason!: null | string;
}
