// Explicit public allowlist for ChangeRequestsController_messages.items.properties.attachments.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class MessagesChangeRequestResponseItemAttachmentsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  fileName!: string;

  @Expose()
  contentType!: string;

  @Expose()
  byteSize!: number;

  @Expose()
  tombstonedAt!: null | string;
}
