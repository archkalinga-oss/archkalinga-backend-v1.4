// Explicit public allowlist for TaskAssignmentConsentController_decide; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import { DecideTaskAssignmentConsentResponseReceiptSerializer } from './decide-task-assignment-consent-response-receipt-serializer.js';
import { OfferTaskAssignmentConsentResponseSerializer } from './offer-task-assignment-consent-response-serializer.js';

@Exclude()
export class DecideTaskAssignmentConsentResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  taskId!: string;

  @Expose()
  status!: 'ACCEPTED' | 'DECLINED';

  @Expose()
  revision!: number;

  @Expose()
  decidedAt!: string;

  @Expose()
  @Type(() => DecideTaskAssignmentConsentResponseReceiptSerializer)
  receipt!: DecideTaskAssignmentConsentResponseReceiptSerializer;

  @Expose()
  replayed!: boolean;

  @Expose()
  @Type(() => OfferTaskAssignmentConsentResponseSerializer)
  current!: OfferTaskAssignmentConsentResponseSerializer;
}
