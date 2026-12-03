// Explicit public allowlist for ChangeRequestsController_read.properties.linkedTasks.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class ReadChangeRequestResponseLinkedTasksItemSerializer {
  @Expose()
  taskId!: string;

  @Expose()
  requiredForResolution!: boolean;

  @Expose()
  completed!: boolean;
}
