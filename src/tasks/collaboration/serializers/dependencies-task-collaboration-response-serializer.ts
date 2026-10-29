// Explicit public allowlist for CollaborationController_dependencies; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { DependenciesTaskCollaborationResponseTasksItemSerializer } from './dependencies-task-collaboration-response-tasks-item-serializer.js';

@Exclude()
export class DependenciesTaskCollaborationResponseSerializer {
  @Expose()
  @Type(() => DependenciesTaskCollaborationResponseTasksItemSerializer)
  tasks!: Array<DependenciesTaskCollaborationResponseTasksItemSerializer>;

  @Expose()
  @Type(() => DependenciesTaskCollaborationResponseTasksItemSerializer)
  checklist!: Array<DependenciesTaskCollaborationResponseTasksItemSerializer>;
}
