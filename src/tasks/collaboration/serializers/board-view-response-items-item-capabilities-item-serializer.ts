// Explicit public allowlist for CollaborationController_view.anyOf.0.properties.items.items.properties.capabilities.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class BoardViewResponseItemsItemCapabilitiesItemSerializer {
  @Expose()
  action!:
    'REOPEN' | 'MOVE' | 'SUBMIT' | 'ACCEPT' | 'REJECT' | 'WITHDRAW' | 'PLACE';

  @Expose()
  allowed!: boolean;

  @Expose()
  reason!: null | string;
}
