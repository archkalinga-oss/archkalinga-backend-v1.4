// Explicit public allowlist for StructureController_branch; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class BranchTaskStructureResponseSerializer {
  @Expose()
  replayed!: boolean;

  @Expose()
  childTaskId!: string;
}
