// Explicit public allowlist for ProjectsMembersController_assignmentMembers.properties.items.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class AssignmentMembersProjectMemberResponseItemsItemSerializer {
  @Expose()
  membershipId!: string;

  @Expose()
  displayName!: string;
}
