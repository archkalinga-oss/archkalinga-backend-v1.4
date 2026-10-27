// Explicit public allowlist for DocumentsController_list.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { ListDocumentResponseItemDocumentSerializer } from "./list-document-response-item-document-serializer.js";
import { ListDocumentResponseItemDefinitionSerializer } from "./list-document-response-item-definition-serializer.js";

@Exclude()
export class ListDocumentResponseItemSerializer {
  @Expose()
  @Type(() => ListDocumentResponseItemDocumentSerializer)
  document!: ListDocumentResponseItemDocumentSerializer;

  @Expose()
  @Type(() => ListDocumentResponseItemDefinitionSerializer)
  definition!: ListDocumentResponseItemDefinitionSerializer;
}
