// Explicit public allowlist for CollaborationController_dependencies.properties.tasks.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class DependenciesTaskCollaborationResponseTasksItemSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

  @Expose()
  predecessorId!: string;

  @Expose()
  successorId!: string;

  @Expose()
  type!: string;

  @Expose()
  lagDays!: string;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
