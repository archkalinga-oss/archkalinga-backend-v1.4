// Explicit public allowlist for TaskAssignmentConsentController_decide.properties.receipt; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class DecideTaskAssignmentConsentResponseReceiptSerializer extends PublicIdentitySerializer {
  @Expose()
  taskId!: string;

  @Expose()
  status!: 'ACCEPTED' | 'DECLINED';

  @Expose()
  revision!: number;

  @Expose()
  decidedAt!: string;
}
