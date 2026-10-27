// Explicit public allowlist for CollaborationController_view.anyOf.1.properties.items.items.properties.description.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import type { JsonValue } from "../../../database/interfaces/json-value.js";

@Exclude()
export class TreeViewResponseItemsItemDescriptionSerializer {
  @Expose()
  type!: "doc";

  @Expose()
  content!: Array<JsonValue>;

  @Expose()
  attrs?: Record<string, JsonValue>;
}
