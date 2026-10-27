// Explicit public allowlist for ApiError.properties.error; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import type { JsonValue } from "../../database/interfaces/json-value.js";

@Exclude()
export class ApiErrorResponseErrorSerializer {
  @Expose()
  code!: string;

  @Expose()
  requestId!: string;

  @Expose()
  details?: JsonValue;
}
