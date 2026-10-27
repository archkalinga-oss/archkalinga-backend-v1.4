// Explicit public allowlist for WorkspacesMembersController_transferOwnership; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class TransferOwnershipWorkspaceMemberResponseSerializer {
  @Expose()
  transferred!: boolean;

  @Expose()
  successorUserId!: string;
}
