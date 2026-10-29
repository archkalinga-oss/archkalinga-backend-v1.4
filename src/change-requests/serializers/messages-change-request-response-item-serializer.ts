// Explicit public allowlist for ChangeRequestsController_messages.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';
import { MessagesChangeRequestResponseItemAttachmentsItemSerializer } from './messages-change-request-response-item-attachments-item-serializer.js';

@Exclude()
export class MessagesChangeRequestResponseItemSerializer extends PublicIdentitySerializer {
  @Expose()
  body!: null | string;

  @Expose()
  @Type(() => MessagesChangeRequestResponseItemAttachmentsItemSerializer)
  attachments!: Array<MessagesChangeRequestResponseItemAttachmentsItemSerializer>;

  @Expose()
  projectId!: string;

  @Expose()
  changeRequestId!: string;

  @Expose()
  authorUserId!: string;

  @Expose()
  deletedAt!: null | string;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
