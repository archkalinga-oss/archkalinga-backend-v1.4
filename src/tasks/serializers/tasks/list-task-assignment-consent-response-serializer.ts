// Explicit public allowlist for TaskAssignmentConsentController_list; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ListTaskAssignmentConsentResponseItemsItemSerializer } from './list-task-assignment-consent-response-items-item-serializer.js';

@Exclude()
export class ListTaskAssignmentConsentResponseSerializer {
  @Expose()
  @Type(() => ListTaskAssignmentConsentResponseItemsItemSerializer)
  items!: Array<ListTaskAssignmentConsentResponseItemsItemSerializer>;

  @Expose()
  nextOffset!: number | null;
}
