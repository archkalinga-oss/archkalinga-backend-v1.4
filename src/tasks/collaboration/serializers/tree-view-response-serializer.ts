// Explicit public allowlist for CollaborationController_view.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { TreeViewResponseItemsItemSerializer } from "./tree-view-response-items-item-serializer.js";

@Exclude()
export class TreeViewResponseSerializer {
  @Expose()
  @Type(() => TreeViewResponseItemsItemSerializer)
  items!: Array<TreeViewResponseItemsItemSerializer>;
}
