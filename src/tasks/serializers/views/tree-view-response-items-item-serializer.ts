// Explicit public allowlist for CollaborationController_view.anyOf.1.properties.items.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import { TaskResponseDescriptionSerializer } from '../tasks/task-response-description-serializer.js';
import { TreeViewResponseItemsItemParentSerializer } from './tree-view-response-items-item-parent-serializer.js';
import { PublicTaskUserSerializer } from '../shared/public-task-user-serializer.js';

@Exclude()
export class TreeViewResponseItemsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  stage?: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';

  @Expose()
  percent?: number;

  @Expose()
  title!: string;

  @Expose()
  @Type(() => TaskResponseDescriptionSerializer)
  description!: string | TaskResponseDescriptionSerializer;

  @Expose()
  @Type(() => TreeViewResponseItemsItemParentSerializer)
  parent!: null | TreeViewResponseItemsItemParentSerializer;

  @Expose()
  @Type(() => PublicTaskUserSerializer)
  assignees!: Array<PublicTaskUserSerializer>;

  @Expose()
  @Type(() => PublicTaskUserSerializer)
  reportee!: PublicTaskUserSerializer;

  @Expose()
  startDate!: null | string;

  @Expose()
  endDate!: null | string;

  @Expose()
  rank!: number;
}
