// Explicit public allowlist for ChangeRequestsController_command; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class CommandChangeRequestResponseSerializer {
  @Expose()
  requestId!: string;

  @Expose()
  revision!: number;

  @Expose()
  status!:
    | "REJECTED"
    | "APPROVED"
    | "RETURNED_FOR_REVISION"
    | "CANCELLED"
    | "NEW"
    | "UNDER_REVIEW"
    | "ESCALATED";

  @Expose()
  reviewRound!: number;
}
