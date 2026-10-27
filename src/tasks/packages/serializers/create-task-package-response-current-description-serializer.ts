// Explicit public allowlist for PackageController_create.properties.current.properties.description.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import type { JsonValue } from "../../../database/interfaces/json-value.js";

@Exclude()
export class CreateTaskPackageResponseCurrentDescriptionSerializer {
  @Expose()
  type!: "doc";

  @Expose()
  content!: Array<JsonValue>;

  @Expose()
  attrs?: Record<string, JsonValue>;
}
