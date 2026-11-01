import { tasksAuditFields } from '../tasks/serializers/shared/audit-fields.js';
import { projectsAuditFields } from '../projects/serializers/audit-fields.js';
import { workspacesAuditFields } from '../workspaces/serializers/audit-fields.js';
import { documentsAuditFields } from '../documents/serializers/audit-fields.js';
import { changeRequestsAuditFields } from '../change-requests/serializers/audit-fields.js';
import { usersAuditFields } from '../users/serializers/audit-fields.js';

export const publicAuditFields: Readonly<Record<string, readonly string[]>> = {
  ...tasksAuditFields,
  ...projectsAuditFields,
  ...workspacesAuditFields,
  ...documentsAuditFields,
  ...changeRequestsAuditFields,
  ...usersAuditFields,
};
