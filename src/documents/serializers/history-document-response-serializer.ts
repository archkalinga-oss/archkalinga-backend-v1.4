// Explicit public allowlist for DocumentsController_history; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ListDocumentResponseItemDocumentSerializer } from './list-document-response-item-document-serializer.js';
import { ListDocumentResponseItemLatestFileSerializer } from './list-document-response-item-latest-file-serializer.js';
import { ListDocumentResponseItemDefinitionSerializer } from './list-document-response-item-definition-serializer.js';
import { HistoryDocumentResponseVersionsPageSerializer } from './history-document-response-versions-page-serializer.js';

@Exclude()
export class HistoryDocumentResponseSerializer {
  @Expose()
  @Type(() => ListDocumentResponseItemDocumentSerializer)
  document!: ListDocumentResponseItemDocumentSerializer;

  @Expose()
  @Type(() => ListDocumentResponseItemLatestFileSerializer)
  versions!: Array<ListDocumentResponseItemLatestFileSerializer>;

  @Expose()
  @Type(() => ListDocumentResponseItemDefinitionSerializer)
  revisions!: Array<ListDocumentResponseItemDefinitionSerializer>;

  @Expose()
  @Type(() => ListDocumentResponseItemLatestFileSerializer)
  currentVersion!: null | ListDocumentResponseItemLatestFileSerializer;

  @Expose()
  offset!: number;

  @Expose()
  limit!: number;

  @Expose()
  @Type(() => HistoryDocumentResponseVersionsPageSerializer)
  versionsPage!: HistoryDocumentResponseVersionsPageSerializer;

  @Expose()
  @Type(() => HistoryDocumentResponseVersionsPageSerializer)
  revisionsPage!: HistoryDocumentResponseVersionsPageSerializer;
}
