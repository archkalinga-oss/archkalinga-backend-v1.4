// Explicit public allowlist for CollaborationController_comments.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../../common/serializers/public-identity.serializer.js";

@Exclude()
export class CommentsTaskCollaborationResponseItemSerializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

  @Expose()
  taskId!: string;

  @Expose()
  authorUserId!: string;

  @Expose()
  parentCommentId!: null | string;

  @Expose()
  body!: string;

  @Expose()
  deletedAt!: null | string;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
