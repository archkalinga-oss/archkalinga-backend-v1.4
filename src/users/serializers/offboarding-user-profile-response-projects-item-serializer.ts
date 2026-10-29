// Explicit public allowlist for ProfileController_offboarding.properties.projects.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class OffboardingUserProfileResponseProjectsItemSerializer {
  @Expose()
  nextAction!: string;

  @Expose()
  projectId!: string;

  @Expose()
  revision!: number;

  @Expose()
  role!: string;

  @Expose()
  protectedRole!: boolean;
}
