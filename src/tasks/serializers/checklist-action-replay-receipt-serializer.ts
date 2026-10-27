// Explicit public allowlist for WorkController_workflow.anyOf.0.properties.receipt; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class ChecklistActionReplayReceiptSerializer {
  @Expose()
  itemId!: string;

  @Expose()
  revision!: number;

  @Expose()
  stage!: "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";

  @Expose()
  submissionId?: string;
}
