// Explicit public allowlist for ChangeRequestsController_list.properties.items.items.properties.route.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ListChangeRequestResponseItemsItemRouteItemSerializer {
  @Expose()
  taskId!: string;

  @Expose()
  userId!: string;
}
