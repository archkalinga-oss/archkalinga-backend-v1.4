// Explicit public allowlist for WorkController_detail.properties.children.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class TaskResponseChildrenItemSerializer extends PublicIdentitySerializer {
  @Expose()
  stage?: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';

  @Expose()
  percent?: number;

  @Expose()
  title!: string;
}
