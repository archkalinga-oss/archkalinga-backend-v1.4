// Explicit public allowlist for CollaborationController_dependencies; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { DependenciesTaskResponseTasksItemSerializer } from './dependencies-task-response-tasks-item-serializer.js';

@Exclude()
export class DependenciesTaskResponseSerializer {
  @Expose()
  @Type(() => DependenciesTaskResponseTasksItemSerializer)
  tasks!: Array<DependenciesTaskResponseTasksItemSerializer>;

  @Expose()
  @Type(() => DependenciesTaskResponseTasksItemSerializer)
  checklist!: Array<DependenciesTaskResponseTasksItemSerializer>;
}
