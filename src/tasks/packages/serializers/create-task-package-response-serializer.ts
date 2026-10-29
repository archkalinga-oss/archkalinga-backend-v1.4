// Explicit public allowlist for PackageController_create; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { CreateTaskPackageResponseReceiptSerializer } from './create-task-package-response-receipt-serializer.js';
import { CreateTaskPackageResponseCurrentSerializer } from './create-task-package-response-current-serializer.js';

@Exclude()
export class CreateTaskPackageResponseSerializer {
  @Expose()
  @Type(() => CreateTaskPackageResponseReceiptSerializer)
  receipt!: CreateTaskPackageResponseReceiptSerializer;

  @Expose()
  @Type(() => CreateTaskPackageResponseCurrentSerializer)
  current!: CreateTaskPackageResponseCurrentSerializer;

  @Expose()
  replayed!: boolean;
}
