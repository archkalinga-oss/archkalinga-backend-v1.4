import type { PublicResponseConstructor } from '../../common/serializers/interfaces/public-response-constructor.js';
import { DefineDocumentResponseSerializer } from './define-document-response-serializer.js';
import { ListDocumentResponseItemSerializer } from './list-document-response-item-serializer.js';
import { ListDocumentResponseItemDocumentSerializer } from './list-document-response-item-document-serializer.js';
import { ListDocumentResponseItemDefinitionSerializer } from './list-document-response-item-definition-serializer.js';
import { ListDocumentResponseItemLatestFileSerializer } from './list-document-response-item-latest-file-serializer.js';
import { ListDocumentResponseItemCapabilitiesSerializer } from './list-document-response-item-capabilities-serializer.js';
import { ListDocumentResponseItemCapabilitiesEditDefinitionSerializer } from './list-document-response-item-capabilities-edit-definition-serializer.js';
import { HistoryDocumentResponseSerializer } from './history-document-response-serializer.js';
import { HistoryDocumentResponseVersionsPageSerializer } from './history-document-response-versions-page-serializer.js';
import { DeleteDefinitionDocumentResponseSerializer } from './delete-definition-document-response-serializer.js';
import { ReferenceDocumentResponseSerializer } from './reference-document-response-serializer.js';
import { UploadDocumentResponseSerializer } from './upload-document-response-serializer.js';
import { TombstoneDocumentResponseSerializer } from './tombstone-document-response-serializer.js';

export const DocumentsResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  DocumentsController_define: DefineDocumentResponseSerializer,
  'DocumentsController_list.items': ListDocumentResponseItemSerializer,
  'DocumentsController_list.items.properties.document':
    ListDocumentResponseItemDocumentSerializer,
  'DocumentsController_list.items.properties.definition':
    ListDocumentResponseItemDefinitionSerializer,
  'DocumentsController_list.items.properties.latestFile.anyOf.1':
    ListDocumentResponseItemLatestFileSerializer,
  'DocumentsController_list.items.properties.capabilities':
    ListDocumentResponseItemCapabilitiesSerializer,
  'DocumentsController_list.items.properties.capabilities.properties.editDefinition':
    ListDocumentResponseItemCapabilitiesEditDefinitionSerializer,
  'DocumentsController_list.items.properties.capabilities.properties.upload':
    ListDocumentResponseItemCapabilitiesEditDefinitionSerializer,
  'DocumentsController_list.items.properties.capabilities.properties.pinOutput':
    ListDocumentResponseItemCapabilitiesEditDefinitionSerializer,
  'DocumentsController_list.items.properties.capabilities.properties.removeDefinition':
    ListDocumentResponseItemCapabilitiesEditDefinitionSerializer,
  DocumentsController_revise: ListDocumentResponseItemDefinitionSerializer,
  DocumentsController_history: HistoryDocumentResponseSerializer,
  'DocumentsController_history.properties.document':
    ListDocumentResponseItemDocumentSerializer,
  'DocumentsController_history.properties.versions.items':
    ListDocumentResponseItemLatestFileSerializer,
  'DocumentsController_history.properties.revisions.items':
    ListDocumentResponseItemDefinitionSerializer,
  'DocumentsController_history.properties.currentVersion.anyOf.1':
    ListDocumentResponseItemLatestFileSerializer,
  'DocumentsController_history.properties.versionsPage':
    HistoryDocumentResponseVersionsPageSerializer,
  'DocumentsController_history.properties.revisionsPage':
    HistoryDocumentResponseVersionsPageSerializer,
  DocumentsController_deleteDefinition:
    DeleteDefinitionDocumentResponseSerializer,
  DocumentsController_reference: ReferenceDocumentResponseSerializer,
  DocumentsController_upload: UploadDocumentResponseSerializer,
  DocumentsController_tombstone: TombstoneDocumentResponseSerializer,
};
