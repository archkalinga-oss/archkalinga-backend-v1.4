// Explicit public allowlist for PackageController_create.properties.receipt; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class CreateTaskPackageResponseReceiptSerializer {
  @Expose()
  taskId!: string;

  @Expose()
  runId!: string;
}
