// Explicit public allowlist for ChecklistController_history.items.properties.evidencePage; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class HistoryChecklistResponseItemEvidencePageSerializer {
  @Expose()
  limit!: number;

  @Expose()
  nextOffset!: null | number;
}
