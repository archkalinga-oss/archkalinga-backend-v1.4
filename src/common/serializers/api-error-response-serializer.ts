// Explicit public allowlist for ApiError; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { ApiErrorResponseErrorSerializer } from "./api-error-response-error-serializer.js";

@Exclude()
export class ApiErrorResponseSerializer {
  @Expose()
  @Type(() => ApiErrorResponseErrorSerializer)
  error!: ApiErrorResponseErrorSerializer;
}
