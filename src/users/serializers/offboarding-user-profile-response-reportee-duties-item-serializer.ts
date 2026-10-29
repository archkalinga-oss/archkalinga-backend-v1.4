// Explicit public allowlist for ProfileController_offboarding.properties.reporteeDuties.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class OffboardingUserProfileResponseReporteeDutiesItemSerializer {
  @Expose()
  nextAction!: string;

  @Expose()
  taskId!: string;

  @Expose()
  projectId!: string;

  @Expose()
  revision!: number;
}
