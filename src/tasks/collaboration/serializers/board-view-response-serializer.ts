// Explicit public allowlist for CollaborationController_view.anyOf.0; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { BoardViewResponseItemsItemSerializer } from "./board-view-response-items-item-serializer.js";

@Exclude()
export class BoardViewResponseSerializer {
  @Expose()
  cardKind!: string;

  @Expose()
  total!: number;

  @Expose()
  hasMore!: boolean;

  @Expose()
  nextOffset!: null | number;

  @Expose()
  @Type(() => BoardViewResponseItemsItemSerializer)
  items!: Array<BoardViewResponseItemsItemSerializer>;
}
