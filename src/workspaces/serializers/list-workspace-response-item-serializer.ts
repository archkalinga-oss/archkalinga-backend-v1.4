// Explicit public allowlist for WorkspacesController_list.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { CreateWorkspaceResponseSerializer } from "./create-workspace-response-serializer.js";

@Exclude()
export class ListWorkspaceResponseItemSerializer {
  @Expose()
  @Type(() => CreateWorkspaceResponseSerializer)
  workspace!: CreateWorkspaceResponseSerializer;
}
