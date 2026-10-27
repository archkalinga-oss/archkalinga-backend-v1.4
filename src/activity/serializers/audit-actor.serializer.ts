import { Exclude, Expose } from "class-transformer";

/** Activity history has a narrower user view than an account/profile endpoint. */
@Exclude()
export class AuditActorSerializer {
  @Expose() id?: string;
  @Expose() displayName?: string;
}
