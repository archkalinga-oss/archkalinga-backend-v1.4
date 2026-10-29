// Explicit public allowlist for CollaborationController_search; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { TreeViewResponseItemsItemParentSerializer } from './tree-view-response-items-item-parent-serializer.js';

@Exclude()
export class SearchTaskCollaborationResponseSerializer {
  @Expose()
  @Type(() => TreeViewResponseItemsItemParentSerializer)
  items!: Array<TreeViewResponseItemsItemParentSerializer>;
}
