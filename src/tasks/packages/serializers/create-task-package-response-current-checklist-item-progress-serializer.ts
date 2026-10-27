// Explicit public allowlist for PackageController_create.properties.current.properties.checklist.items.properties.progress; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class CreateTaskPackageResponseCurrentChecklistItemProgressSerializer {
  @Expose()
  stage!: "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";

  @Expose()
  percent!: number;
}
