// Explicit public allowlist for PackageController_create.properties.current.properties.checklist.items.properties.capabilities.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class CreateTaskPackageResponseCurrentChecklistItemCapabilitiesItemSerializer {
  @Expose()
  action!:
    "REOPEN" | "MOVE" | "SUBMIT" | "ACCEPT" | "REJECT" | "WITHDRAW" | "PLACE";

  @Expose()
  allowed!: boolean;

  @Expose()
  reason!: null | string;
}
