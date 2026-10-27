// Explicit public allowlist for CollaborationController_comment; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { PublicIdentitySerializer } from "../../../common/serializers/public-identity.serializer.js";
import { CommentTaskCollaborationResponseReceiptSerializer } from "./comment-task-collaboration-response-receipt-serializer.js";
import { CommentsTaskCollaborationResponseItemSerializer } from "./comments-task-collaboration-response-item-serializer.js";

@Exclude()
export class CommentTaskCollaborationResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  replayed!: boolean;

  @Expose()
  @Type(() => CommentTaskCollaborationResponseReceiptSerializer)
  receipt!: CommentTaskCollaborationResponseReceiptSerializer;

  @Expose()
  @Type(() => CommentsTaskCollaborationResponseItemSerializer)
  current!: null | CommentsTaskCollaborationResponseItemSerializer;
}
