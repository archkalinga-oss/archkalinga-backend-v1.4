// Explicit public allowlist for CollaborationController_comment; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import { MoveTaskStructureResponseSerializer } from '../structure/move-task-structure-response-serializer.js';
import { CommentsTaskResponseItemSerializer } from './comments-task-response-item-serializer.js';

@Exclude()
export class CommentTaskResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  replayed!: boolean;

  @Expose()
  @Type(() => MoveTaskStructureResponseSerializer)
  receipt!: MoveTaskStructureResponseSerializer;

  @Expose()
  @Type(() => CommentsTaskResponseItemSerializer)
  current!: null | CommentsTaskResponseItemSerializer;
}
