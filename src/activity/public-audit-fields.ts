import { tasksAuditFields } from './fields/tasks.js';
import { projectsAuditFields } from './fields/projects.js';
import { workspacesAuditFields } from './fields/workspaces.js';
import { documentsAuditFields } from './fields/documents.js';
import { changeRequestsAuditFields } from './fields/change-requests.js';
import { usersAuditFields } from './fields/users.js';

/** Audits use public UUID facts and no loaded relations or internal numeric keys. */
export const publicAuditFields: Readonly<Record<string, readonly string[]>> = {
  ...tasksAuditFields,
  ...projectsAuditFields,
  ...workspacesAuditFields,
  ...documentsAuditFields,
  ...changeRequestsAuditFields,
  ...usersAuditFields,
};
