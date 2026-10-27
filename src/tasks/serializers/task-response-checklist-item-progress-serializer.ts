// Explicit public allowlist for WorkController_create.properties.checklist.items.properties.progress; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class TaskResponseChecklistItemProgressSerializer {
  @Expose()
  stage!: "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";

  @Expose()
  percent!: number;
}
