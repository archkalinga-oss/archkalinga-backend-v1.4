// Explicit public allowlist for ChangeRequestsController_read; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';
import { ReadChangeRequestResponseDocumentsItemSerializer } from './read-change-request-response-documents-item-serializer.js';
import { ReadChangeRequestResponseReviewsItemSerializer } from './read-change-request-response-reviews-item-serializer.js';
import { ReadChangeRequestResponseCapabilitiesSerializer } from './read-change-request-response-capabilities-serializer.js';

@Exclude()
export class ReadChangeRequestResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  @Type(() => ReadChangeRequestResponseDocumentsItemSerializer)
  documents!: Array<ReadChangeRequestResponseDocumentsItemSerializer>;

  @Expose()
  @Type(() => ReadChangeRequestResponseReviewsItemSerializer)
  reviews!: Array<ReadChangeRequestResponseReviewsItemSerializer>;

  @Expose()
  @Type(() => ReadChangeRequestResponseCapabilitiesSerializer)
  capabilities!: ReadChangeRequestResponseCapabilitiesSerializer;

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
