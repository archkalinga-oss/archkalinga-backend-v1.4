// Explicit public allowlist for ChecklistController_edit; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../../common/serializers/public-identity.serializer.js';

@Exclude()
export class EditChecklistResponseSerializer extends PublicIdentitySerializer {
  @Expose()
  revision!: number;
}
