// Explicit public allowlist for ChangeRequestsController_list.properties.items.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ListChangeRequestResponseItemsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  checklistItemId!: null | string;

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
  status!: string;

  @Expose()
  reviewRound!: number;

  @Expose()
  escalatedToUserId!: null | string;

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
}
