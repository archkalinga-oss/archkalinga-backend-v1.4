// Explicit public allowlist for ChangeRequestsController_read; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';
import { ReadChangeRequestResponseDocumentsItemSerializer } from './read-change-request-response-documents-item-serializer.js';
import { ReadChangeRequestResponseCapabilitiesSerializer } from './read-change-request-response-capabilities-serializer.js';
import { ListChangeRequestResponseItemsItemRouteItemSerializer } from './list-change-request-response-items-item-route-item-serializer.js';
import { ReadChangeRequestResponseLinkedTasksItemSerializer } from './read-change-request-response-linked-tasks-item-serializer.js';

@Exclude()
export class ReadChangeRequestResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  @Type(() => ReadChangeRequestResponseDocumentsItemSerializer)
  documents!: Array<ReadChangeRequestResponseDocumentsItemSerializer>;

  @Expose()
  @Type(() => ReadChangeRequestResponseCapabilitiesSerializer)
  capabilities!: ReadChangeRequestResponseCapabilitiesSerializer;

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
  @Type(() => ReadChangeRequestResponseLinkedTasksItemSerializer)
  linkedTasks!: Array<ReadChangeRequestResponseLinkedTasksItemSerializer>;

  @Expose()
  workRequired!: boolean;
}
