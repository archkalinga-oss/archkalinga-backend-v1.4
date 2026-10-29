// Explicit public allowlist for ConfigurationController_list.items.anyOf.0; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { PublicIdentitySerializer } from '../../common/serializers/public-identity.serializer.js';

@Exclude()
export class ListProjectClassificationResponseItemVariant1Serializer extends PublicIdentitySerializer {
  @Expose()
  projectId!: string;

  @Expose()
  name!: string;

  @Expose()
  color!: null | string;

  @Expose()
  description!: string;

  @Expose()
  rank!: number;

  @Expose()
  active!: boolean;

  @Expose()
  revision!: number;

  @Expose()
  updatedAt!: string;

  @Expose()
  createdAt!: string;
}
