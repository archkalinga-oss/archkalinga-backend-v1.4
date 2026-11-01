// Explicit public allowlist for WorkController_list; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ListTaskResponseItemsItemSerializer } from './list-task-response-items-item-serializer.js';

@Exclude()
export class ListTaskResponseSerializer {
  @Expose()
  projectPercent?: number;

  @Expose()
  @Type(() => ListTaskResponseItemsItemSerializer)
  items!: Array<ListTaskResponseItemsItemSerializer>;

  @Expose()
  total!: number;
}
