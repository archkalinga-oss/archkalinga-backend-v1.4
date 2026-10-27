// Explicit public allowlist for WorkController_edit.properties.receipt.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class EditTaskResponseReceiptVariant2Serializer {
  @Expose()
  itemId!: string;

  @Expose()
  revision!: number;
}
