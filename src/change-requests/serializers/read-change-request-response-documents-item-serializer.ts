// Explicit public allowlist for ChangeRequestsController_read.properties.documents.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";

@Exclude()
export class ReadChangeRequestResponseDocumentsItemSerializer {
  @Expose()
  documentId!: string;
}
