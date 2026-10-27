import type { PublicResponseConstructor } from "./interfaces/public-response-constructor.js";
import { ApiErrorResponseSerializer } from "./api-error-response-serializer.js";
import { ApiErrorResponseErrorSerializer } from "./api-error-response-error-serializer.js";

export const CommonResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  ApiError: ApiErrorResponseSerializer,
  "ApiError.properties.error": ApiErrorResponseErrorSerializer,
};
