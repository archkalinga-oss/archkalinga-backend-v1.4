// Explicit public allowlist for ChangeRequestsController_list; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { ListChangeRequestResponseItemsItemSerializer } from "./list-change-request-response-items-item-serializer.js";

@Exclude()
export class ListChangeRequestResponseSerializer {
  @Expose()
  @Type(() => ListChangeRequestResponseItemsItemSerializer)
  items!: Array<ListChangeRequestResponseItemsItemSerializer>;

  @Expose()
  hasMore!: boolean;
}
