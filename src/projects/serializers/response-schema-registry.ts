import type { PublicResponseConstructor } from '../../common/serializers/interfaces/public-response-constructor.js';
import { CreateProjectResponseSerializer } from './create-project-response-serializer.js';
import { ListProjectResponseItemSerializer } from './list-project-response-item-serializer.js';
import { DetailProjectResponseSerializer } from './detail-project-response-serializer.js';
import { DetailProjectResponseMembershipSerializer } from './detail-project-response-membership-serializer.js';
import { DetailProjectResponseStatusesItemSerializer } from './detail-project-response-statuses-item-serializer.js';
import { DetailProjectResponseRolesItemSerializer } from './detail-project-response-roles-item-serializer.js';
import { MembersProjectResponseItemSerializer } from './members-project-response-item-serializer.js';
import { AssignmentMembersProjectMemberResponseSerializer } from './assignment-members-project-member-response-serializer.js';
import { AssignmentMembersProjectMemberResponseItemsItemSerializer } from './assignment-members-project-member-response-items-item-serializer.js';
import { TransferOwnershipProjectMemberResponseSerializer } from './transfer-ownership-project-member-response-serializer.js';
import { RemoveRoleProjectResponseSerializer } from './remove-role-project-response-serializer.js';
import { InviteProjectResponseSerializer } from './invite-project-response-serializer.js';
import { DecideProjectResponseSerializer } from './decide-project-response-serializer.js';
import { ListProjectClassificationResponseItemVariant1Serializer } from './list-project-classification-response-item-variant1-serializer.js';

export const ProjectsResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  ProjectsController_create: CreateProjectResponseSerializer,
  'ProjectsController_list.items': ListProjectResponseItemSerializer,
  'ProjectsController_list.items.properties.project':
    CreateProjectResponseSerializer,
  ProjectsController_detail: DetailProjectResponseSerializer,
  'ProjectsController_detail.properties.membership':
    DetailProjectResponseMembershipSerializer,
  'ProjectsController_detail.properties.statuses.items':
    DetailProjectResponseStatusesItemSerializer,
  'ProjectsController_detail.properties.roles.items':
    DetailProjectResponseRolesItemSerializer,
  ProjectsController_update: CreateProjectResponseSerializer,
  'ProjectsController_members.items': MembersProjectResponseItemSerializer,
  'ProjectsController_members.items.properties.membership':
    DetailProjectResponseMembershipSerializer,
  ProjectsMembersController_assignmentMembers:
    AssignmentMembersProjectMemberResponseSerializer,
  'ProjectsMembersController_assignmentMembers.properties.items.items':
    AssignmentMembersProjectMemberResponseItemsItemSerializer,
  ProjectsController_member: DetailProjectResponseMembershipSerializer,
  ProjectsMembersController_transferOwnership:
    TransferOwnershipProjectMemberResponseSerializer,
  ProjectsController_role: DetailProjectResponseRolesItemSerializer,
  ProjectsController_updateRole: DetailProjectResponseRolesItemSerializer,
  ProjectsController_removeRole: RemoveRoleProjectResponseSerializer,
  ProjectsController_invite: InviteProjectResponseSerializer,
  ProjectsController_decide: DecideProjectResponseSerializer,
  ProjectsController_revoke: DecideProjectResponseSerializer,
  'ConfigurationController_list.items.anyOf.0':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_list.items.anyOf.1':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_list.items.anyOf.2':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_list.items.anyOf.3':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_create.anyOf.0':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_create.anyOf.1':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_create.anyOf.2':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_create.anyOf.3':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_update.anyOf.0':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_update.anyOf.1':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_update.anyOf.2':
    ListProjectClassificationResponseItemVariant1Serializer,
  'ConfigurationController_update.anyOf.3':
    ListProjectClassificationResponseItemVariant1Serializer,
  ConfigurationController_remove: RemoveRoleProjectResponseSerializer,
  ConfigurationController_status: DetailProjectResponseStatusesItemSerializer,
  ConfigurationController_updateStatus:
    DetailProjectResponseStatusesItemSerializer,
  ConfigurationController_removeStatus: RemoveRoleProjectResponseSerializer,
};
