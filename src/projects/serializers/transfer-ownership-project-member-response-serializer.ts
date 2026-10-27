// Explicit public allowlist for ProjectsMembersController_transferOwnership; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class TransferOwnershipProjectMemberResponseSerializer {
  @Expose()
  transferred!: boolean;

  @Expose()
  successorUserId!: string;
}
