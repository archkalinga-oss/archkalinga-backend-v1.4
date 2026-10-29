// Explicit public allowlist for ProfileController_offboarding.properties.workspaces.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class OffboardingUserProfileResponseWorkspacesItemSerializer {
  @Expose()
  nextAction!: string;

  @Expose()
  workspaceId!: string;

  @Expose()
  revision!: number;

  @Expose()
  role!: string;

  @Expose()
  protectedRole!: boolean;
}
