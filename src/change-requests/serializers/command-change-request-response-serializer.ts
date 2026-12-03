// Explicit public allowlist for ChangeRequestsController_command; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class CommandChangeRequestResponseSerializer {
  @Expose()
  requestId!: string;

  @Expose()
  revision!: number;

  @Expose()
  status!:
    | 'OPEN'
    | 'ESCALATED'
    | 'AWAITING_WORK'
    | 'RESOLUTION_PROPOSED'
    | 'RESOLVED'
    | 'CLOSED';

  @Expose()
  currentResponsibleUserId!: string;

  @Expose()
  currentLevel!: number;
}
