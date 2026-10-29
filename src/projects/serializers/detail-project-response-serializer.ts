// Explicit public allowlist for ProjectsController_detail; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';
import { DetailProjectResponseMembershipSerializer } from './detail-project-response-membership-serializer.js';
import { DetailProjectResponseStatusesItemSerializer } from './detail-project-response-statuses-item-serializer.js';
import { DetailProjectResponseRolesItemSerializer } from './detail-project-response-roles-item-serializer.js';
import type { JsonValue } from '../../database/interfaces/json-value.js';

@Exclude()
export class DetailProjectResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  @Type(() => DetailProjectResponseMembershipSerializer)
  membership!: DetailProjectResponseMembershipSerializer;

  @Expose()
  permissions!: JsonValue;

  @Expose()
  @Type(() => DetailProjectResponseStatusesItemSerializer)
  statuses!: Array<DetailProjectResponseStatusesItemSerializer>;

  @Expose()
  @Type(() => DetailProjectResponseRolesItemSerializer)
  roles!: Array<DetailProjectResponseRolesItemSerializer>;

  @Expose()
  workspaceId!: string;

  @Expose()
  name!: string;

  @Expose()
  description!: string;

  @Expose()
  createdByUserId!: string;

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

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
