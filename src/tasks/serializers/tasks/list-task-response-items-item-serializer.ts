// Explicit public allowlist for WorkController_list.properties.items.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ListTaskResponseItemsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  stage?: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';

  @Expose()
  percent?: number;

  @Expose()
  title!: string;

  @Expose()
  revision!: number;

  @Expose()
  taskTypeId!: null | string;

  @Expose()
  priorityId!: null | string;

  @Expose()
  severityId!: null | string;
}
