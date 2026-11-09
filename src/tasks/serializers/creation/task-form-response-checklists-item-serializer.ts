// Explicit public allowlist for TaskEditWizardController_getTaskForm.properties.checklists.items; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';
import { TaskFormResponseChecklistsItemDeliverablesItemSerializer } from './task-form-response-checklists-item-deliverables-item-serializer.js';

@Exclude()
export class TaskFormResponseChecklistsItemSerializer extends PublicIdentitySerializer {
  @Expose()
  expectedRevision!: number;

  @Expose()
  localId!: string;

  @Expose()
  title!: string;

  @Expose()
  description!: string;

  @Expose()
  durationDays?: number;

  @Expose()
  earliestStartDate!: string | null;

  @Expose()
  manualStartDate!: string | null;

  @Expose()
  manualFinishDate!: string | null;

  @Expose()
  @Type(() => TaskFormResponseChecklistsItemDeliverablesItemSerializer)
  deliverables!: Array<TaskFormResponseChecklistsItemDeliverablesItemSerializer>;
}
