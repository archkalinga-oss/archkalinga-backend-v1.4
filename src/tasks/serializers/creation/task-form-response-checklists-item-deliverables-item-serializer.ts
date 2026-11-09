// Explicit public allowlist for TaskEditWizardController_getTaskForm.properties.checklists.items.properties.deliverables.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class TaskFormResponseChecklistsItemDeliverablesItemSerializer extends PublicIdentitySerializer {
  @Expose()
  expectedRevision!: number;

  @Expose()
  name!: string;

  @Expose()
  description!: string;
}
