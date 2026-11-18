// Explicit public allowlist for DocumentsController_history.properties.versionsPage; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class HistoryDocumentResponseVersionsPageSerializer {
  @Expose()
  offset!: number;

  @Expose()
  limit!: number;

  @Expose()
  nextOffset!: null | number;
}
