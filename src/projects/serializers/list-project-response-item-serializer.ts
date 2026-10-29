// Explicit public allowlist for ProjectsController_list.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { CreateProjectResponseSerializer } from './create-project-response-serializer.js';

@Exclude()
export class ListProjectResponseItemSerializer {
  @Expose()
  @Type(() => CreateProjectResponseSerializer)
  project!: CreateProjectResponseSerializer;
}
