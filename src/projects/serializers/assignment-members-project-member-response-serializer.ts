// Explicit public allowlist for ProjectsMembersController_assignmentMembers; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { AssignmentMembersProjectMemberResponseItemsItemSerializer } from './assignment-members-project-member-response-items-item-serializer.js';

@Exclude()
export class AssignmentMembersProjectMemberResponseSerializer {
  @Expose()
  @Type(() => AssignmentMembersProjectMemberResponseItemsItemSerializer)
  items!: Array<AssignmentMembersProjectMemberResponseItemsItemSerializer>;

  @Expose()
  nextOffset!: null | number;
}
