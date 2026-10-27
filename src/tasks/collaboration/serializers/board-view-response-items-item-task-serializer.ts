// Explicit public allowlist for CollaborationController_view.anyOf.0.properties.items.items.properties.task; regenerate only with reviewed contract changes.
import { Exclude, Expose } from "class-transformer";
import { PublicIdentitySerializer } from "../../../common/serializers/public-identity.serializer.js";

@Exclude()
export class BoardViewResponseItemsItemTaskSerializer extends PublicIdentitySerializer {
  @Expose()
  title!: string;

  @Expose()
  reporteeMembershipId!: null | string;

  @Expose()
  reporteeUserId!: string;

  @Expose()
  assigneeUserIds!: Array<string>;

  @Expose()
  assigneeMembershipIds!: Array<string>;
}
