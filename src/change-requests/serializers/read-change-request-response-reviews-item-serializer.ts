// Explicit public allowlist for ChangeRequestsController_read.properties.reviews.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ReadChangeRequestResponseReviewsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

  @Expose()
  changeRequestId!: string;

  @Expose()
  reviewerUserId!: string;

  @Expose()
  reviewRound!: number;

  @Expose()
  decision!: null | string;

  @Expose()
  reason!: null | string;

  @Expose()
  decidedAt!: null | string;

  @Expose()
  createdAt!: string;
}
