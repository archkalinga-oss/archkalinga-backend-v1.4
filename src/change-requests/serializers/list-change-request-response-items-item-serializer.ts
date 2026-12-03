// Explicit public allowlist for ChangeRequestsController_list.properties.items.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';
import { ListChangeRequestResponseItemsItemRouteItemSerializer } from './list-change-request-response-items-item-route-item-serializer.js';

@Exclude()
export class ListChangeRequestResponseItemsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

  @Expose()
  taskId!: string;

  @Expose()
  createdByUserId!: string;

  @Expose()
  title!: string;

  @Expose()
  reason!: string;

  @Expose()
  impactType!: string;

  @Expose()
  priority!: string;

  @Expose()
  costImpact!: null | string;

  @Expose()
  timeImpactDays!: null | string;

  @Expose()
  proposedChanges!: string;

  @Expose()
  status!:
    | 'OPEN'
    | 'ESCALATED'
    | 'AWAITING_WORK'
    | 'RESOLUTION_PROPOSED'
    | 'RESOLVED'
    | 'CLOSED';

  @Expose()
  resolution!: null | string;

  @Expose()
  resolvedByUserId!: null | string;

  @Expose()
  resolvedAt!: null | string;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;

  @Expose()
  @Type(() => ListChangeRequestResponseItemsItemRouteItemSerializer)
  route!: Array<ListChangeRequestResponseItemsItemRouteItemSerializer>;

  @Expose()
  currentLevel!: number;

  @Expose()
  currentResponsibleUserId!: string;

  @Expose()
  closureReason!: null | string;

  @Expose()
  workRequired!: boolean;
}
