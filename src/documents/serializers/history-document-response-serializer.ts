// Explicit public allowlist for DocumentsController_history; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ListDocumentResponseItemDocumentSerializer } from './list-document-response-item-document-serializer.js';
import { HistoryDocumentResponseVersionsItemSerializer } from './history-document-response-versions-item-serializer.js';
import { ListDocumentResponseItemDefinitionSerializer } from './list-document-response-item-definition-serializer.js';

@Exclude()
export class HistoryDocumentResponseSerializer {
  @Expose()
  @Type(() => ListDocumentResponseItemDocumentSerializer)
  document!: ListDocumentResponseItemDocumentSerializer;

  @Expose()
  @Type(() => HistoryDocumentResponseVersionsItemSerializer)
  versions!: Array<HistoryDocumentResponseVersionsItemSerializer>;

  @Expose()
  @Type(() => ListDocumentResponseItemDefinitionSerializer)
  revisions!: Array<ListDocumentResponseItemDefinitionSerializer>;

  @Expose()
  @Type(() => HistoryDocumentResponseVersionsItemSerializer)
  currentVersion!: null | HistoryDocumentResponseVersionsItemSerializer;

  @Expose()
  offset!: number;

  @Expose()
  limit!: number;
}
