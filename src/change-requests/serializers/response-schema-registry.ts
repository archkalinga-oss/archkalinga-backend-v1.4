import type { PublicResponseConstructor } from '../../common/serializers/interfaces/public-response-constructor.js';
import { CreateChangeRequestResponseSerializer } from './create-change-request-response-serializer.js';
import { ListChangeRequestResponseSerializer } from './list-change-request-response-serializer.js';
import { ListChangeRequestResponseItemsItemSerializer } from './list-change-request-response-items-item-serializer.js';
import { ReadChangeRequestResponseSerializer } from './read-change-request-response-serializer.js';
import { ReadChangeRequestResponseDocumentsItemSerializer } from './read-change-request-response-documents-item-serializer.js';
import { ReadChangeRequestResponseReviewsItemSerializer } from './read-change-request-response-reviews-item-serializer.js';
import { ReadChangeRequestResponseCapabilitiesSerializer } from './read-change-request-response-capabilities-serializer.js';
import { ImpactMapChangeRequestResponseSerializer } from './impact-map-change-request-response-serializer.js';
import { ImpactMapChangeRequestResponseNodesItemVariant1Serializer } from './impact-map-change-request-response-nodes-item-variant1-serializer.js';
import { ImpactMapChangeRequestResponseNodesItemVariant2Serializer } from './impact-map-change-request-response-nodes-item-variant2-serializer.js';
import { ImpactMapChangeRequestResponseEdgesItemSerializer } from './impact-map-change-request-response-edges-item-serializer.js';
import { ImpactMapChangeRequestResponseImpactSerializer } from './impact-map-change-request-response-impact-serializer.js';
import { CommandChangeRequestResponseSerializer } from './command-change-request-response-serializer.js';
import { MessagesChangeRequestResponseItemSerializer } from './messages-change-request-response-item-serializer.js';
import { MessagesChangeRequestResponseItemAttachmentsItemSerializer } from './messages-change-request-response-item-attachments-item-serializer.js';
import { MessageChangeRequestResponseSerializer } from './message-change-request-response-serializer.js';
import { EditMessageChangeRequestResponseSerializer } from './edit-message-change-request-response-serializer.js';

export const ChangeRequestsResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  ChangeRequestsController_create: CreateChangeRequestResponseSerializer,
  ChangeRequestsController_list: ListChangeRequestResponseSerializer,
  'ChangeRequestsController_list.properties.items.items':
    ListChangeRequestResponseItemsItemSerializer,
  ChangeRequestsController_read: ReadChangeRequestResponseSerializer,
  'ChangeRequestsController_read.properties.documents.items':
    ReadChangeRequestResponseDocumentsItemSerializer,
  'ChangeRequestsController_read.properties.reviews.items':
    ReadChangeRequestResponseReviewsItemSerializer,
  'ChangeRequestsController_read.properties.capabilities':
    ReadChangeRequestResponseCapabilitiesSerializer,
  ChangeRequestsController_impactMap: ImpactMapChangeRequestResponseSerializer,
  'ChangeRequestsController_impactMap.properties.nodes.items.anyOf.0':
    ImpactMapChangeRequestResponseNodesItemVariant1Serializer,
  'ChangeRequestsController_impactMap.properties.nodes.items.anyOf.1':
    ImpactMapChangeRequestResponseNodesItemVariant2Serializer,
  'ChangeRequestsController_impactMap.properties.edges.items':
    ImpactMapChangeRequestResponseEdgesItemSerializer,
  'ChangeRequestsController_impactMap.properties.impact':
    ImpactMapChangeRequestResponseImpactSerializer,
  ChangeRequestsController_command: CommandChangeRequestResponseSerializer,
  'ChangeRequestsController_messages.items':
    MessagesChangeRequestResponseItemSerializer,
  'ChangeRequestsController_messages.items.properties.attachments.items':
    MessagesChangeRequestResponseItemAttachmentsItemSerializer,
  ChangeRequestsController_message: MessageChangeRequestResponseSerializer,
  ChangeRequestsController_editMessage:
    EditMessageChangeRequestResponseSerializer,
  ChangeRequestFilesController_upload: MessageChangeRequestResponseSerializer,
  ChangeRequestFilesController_multipart:
    MessageChangeRequestResponseSerializer,
};
