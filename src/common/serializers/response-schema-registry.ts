import type { PublicResponseConstructor } from './interfaces/public-response-constructor.js';
import { CommonResponseSchemas } from './common-response-schema-registry.js';
import { UsersResponseSchemas } from '../../users/serializers/response-schema-registry.js';
import { WorkspacesResponseSchemas } from '../../workspaces/serializers/response-schema-registry.js';
import { ProjectsResponseSchemas } from '../../projects/serializers/response-schema-registry.js';
import { TasksResponseSchemas } from '../../tasks/serializers/response-schema-registry.js';
import { DocumentsResponseSchemas } from '../../documents/serializers/response-schema-registry.js';
import { ChangeRequestsResponseSchemas } from '../../change-requests/serializers/response-schema-registry.js';
import { NotificationsResponseSchemas } from '../../notifications/serializers/response-schema-registry.js';

/** Every closed response shape resolves to a feature-owned explicit allowlist. */
export const responseSchemaRegistry: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  ...CommonResponseSchemas,
  ...UsersResponseSchemas,
  ...WorkspacesResponseSchemas,
  ...ProjectsResponseSchemas,
  ...TasksResponseSchemas,
  ...DocumentsResponseSchemas,
  ...ChangeRequestsResponseSchemas,
  ...NotificationsResponseSchemas,
};
