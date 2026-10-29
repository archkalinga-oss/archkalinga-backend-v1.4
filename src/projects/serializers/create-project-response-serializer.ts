// Explicit public allowlist for ProjectsController_create; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class CreateProjectResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  name!: string;

  @Expose()
  createdByUserId!: string;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;

  @Expose()
  description!: string;

  @Expose()
  workspaceId!: string;

  @Expose()
  archivedAt!: null | string;

  @Expose()
  plannedStartDate!: null | string;

  @Expose()
  requiredFinishDate!: null | string;

  @Expose()
  scheduleInputRevision!: number;

  @Expose()
  currentScheduleRunId!: null | string;
}
