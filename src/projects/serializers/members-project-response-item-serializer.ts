// Explicit public allowlist for ProjectsController_members.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { DetailProjectResponseMembershipSerializer } from './detail-project-response-membership-serializer.js';

@Exclude()
export class MembersProjectResponseItemSerializer {
  @Expose()
  @Type(() => DetailProjectResponseMembershipSerializer)
  membership!: DetailProjectResponseMembershipSerializer;

  @Expose()
  displayName!: string;

  @Expose()
  email!: string;
}
