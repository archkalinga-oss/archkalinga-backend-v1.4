// Explicit public allowlist for WorkspacesController_members.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { DetailWorkspaceResponseMembershipSerializer } from './detail-workspace-response-membership-serializer.js';

@Exclude()
export class MembersWorkspaceResponseItemSerializer {
  @Expose()
  @Type(() => DetailWorkspaceResponseMembershipSerializer)
  membership!: DetailWorkspaceResponseMembershipSerializer;

  @Expose()
  displayName!: string;

  @Expose()
  email!: string;
}
