import { isUUID } from "class-validator";
import { DomainError } from "../errors/domain-error.js";
import { Exclude, Expose, Transform } from "class-transformer";

/** Public identifiers remain UUIDs. Internal numeric primary keys are never allowlisted. */
@Exclude()
export abstract class PublicIdentitySerializer {
  @Expose()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== "string" || !isUUID(value))
      throw new DomainError("INVALID_PUBLIC_RESPONSE", 500);
    return value;
  })
  id!: string;
}
