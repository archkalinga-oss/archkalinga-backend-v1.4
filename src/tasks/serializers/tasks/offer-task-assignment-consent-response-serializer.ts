// Explicit public allowlist for TaskAssignmentConsentController_offer; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class OfferTaskAssignmentConsentResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  revision!: number;

  @Expose()
  status!: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';

  @Expose()
  decidedAt!: null | string;

  @Expose()
  taskId!: string;

  @Expose()
  title!: string;

  @Expose()
  projectId!: string;

  @Expose()
  projectName!: string;

  @Expose()
  workspaceId!: string;

  @Expose()
  workspaceName!: string;

  @Expose()
  canDecide!: boolean;
}
