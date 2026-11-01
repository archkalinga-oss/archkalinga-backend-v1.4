// Explicit public allowlist for StructureController_reopen; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ReopenTaskStructureResponseSerializer {
  @Expose()
  taskId!: string;

  @Expose()
  reopenedItemIds!: Array<string>;
}
