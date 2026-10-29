// Explicit public allowlist for ChangeRequestsController_impactMap; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ImpactMapChangeRequestResponseNodesItemVariant1Serializer } from './impact-map-change-request-response-nodes-item-variant1-serializer.js';
import { ImpactMapChangeRequestResponseNodesItemVariant2Serializer } from './impact-map-change-request-response-nodes-item-variant2-serializer.js';
import { ImpactMapChangeRequestResponseEdgesItemSerializer } from './impact-map-change-request-response-edges-item-serializer.js';
import { ImpactMapChangeRequestResponseImpactSerializer } from './impact-map-change-request-response-impact-serializer.js';

@Exclude()
export class ImpactMapChangeRequestResponseSerializer {
  @Expose()
  nodes!: Array<
    | ImpactMapChangeRequestResponseNodesItemVariant1Serializer
    | ImpactMapChangeRequestResponseNodesItemVariant2Serializer
  >;

  @Expose()
  @Type(() => ImpactMapChangeRequestResponseEdgesItemSerializer)
  edges!: Array<ImpactMapChangeRequestResponseEdgesItemSerializer>;

  @Expose()
  @Type(() => ImpactMapChangeRequestResponseImpactSerializer)
  impact!: ImpactMapChangeRequestResponseImpactSerializer;
}
