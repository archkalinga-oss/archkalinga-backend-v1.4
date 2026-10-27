// Explicit public allowlist for ProfileController_offboarding; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from "class-transformer";
import { OffboardingUserProfileResponseReporteeDutiesItemSerializer } from "./offboarding-user-profile-response-reportee-duties-item-serializer.js";
import { OffboardingUserProfileResponseWorkspacesItemSerializer } from "./offboarding-user-profile-response-workspaces-item-serializer.js";
import { OffboardingUserProfileResponseProjectsItemSerializer } from "./offboarding-user-profile-response-projects-item-serializer.js";

@Exclude()
export class OffboardingUserProfileResponseSerializer {
  @Expose()
  @Type(() => OffboardingUserProfileResponseReporteeDutiesItemSerializer)
  reporteeDuties!: Array<OffboardingUserProfileResponseReporteeDutiesItemSerializer>;

  @Expose()
  @Type(() => OffboardingUserProfileResponseWorkspacesItemSerializer)
  workspaces!: Array<OffboardingUserProfileResponseWorkspacesItemSerializer>;

  @Expose()
  @Type(() => OffboardingUserProfileResponseProjectsItemSerializer)
  projects!: Array<OffboardingUserProfileResponseProjectsItemSerializer>;

  @Expose()
  nextOffset!: null | number;
}
