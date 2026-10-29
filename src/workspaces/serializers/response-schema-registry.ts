import type { PublicResponseConstructor } from '../../common/serializers/interfaces/public-response-constructor.js';
import { CreateWorkspaceResponseSerializer } from './create-workspace-response-serializer.js';
import { ListWorkspaceResponseItemSerializer } from './list-workspace-response-item-serializer.js';
import { DetailWorkspaceResponseSerializer } from './detail-workspace-response-serializer.js';
import { DetailWorkspaceResponseRolesItemSerializer } from './detail-workspace-response-roles-item-serializer.js';
import { DetailWorkspaceResponseMembershipSerializer } from './detail-workspace-response-membership-serializer.js';
import { MembersWorkspaceResponseItemSerializer } from './members-workspace-response-item-serializer.js';
import { TransferOwnershipWorkspaceMemberResponseSerializer } from './transfer-ownership-workspace-member-response-serializer.js';
import { RemoveRoleWorkspaceResponseSerializer } from './remove-role-workspace-response-serializer.js';
import { InviteWorkspaceResponseSerializer } from './invite-workspace-response-serializer.js';
import { DecideWorkspaceResponseSerializer } from './decide-workspace-response-serializer.js';

export const WorkspacesResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  WorkspacesController_create: CreateWorkspaceResponseSerializer,
  'WorkspacesController_list.items': ListWorkspaceResponseItemSerializer,
  'WorkspacesController_list.items.properties.workspace':
    CreateWorkspaceResponseSerializer,
  WorkspacesController_detail: DetailWorkspaceResponseSerializer,
  'WorkspacesController_detail.properties.roles.items':
    DetailWorkspaceResponseRolesItemSerializer,
  'WorkspacesController_detail.properties.membership':
    DetailWorkspaceResponseMembershipSerializer,
  WorkspacesController_update: CreateWorkspaceResponseSerializer,
  'WorkspacesController_members.items': MembersWorkspaceResponseItemSerializer,
  'WorkspacesController_members.items.properties.membership':
    DetailWorkspaceResponseMembershipSerializer,
  WorkspacesController_member: DetailWorkspaceResponseMembershipSerializer,
  WorkspacesMembersController_transferOwnership:
    TransferOwnershipWorkspaceMemberResponseSerializer,
  WorkspacesController_role: DetailWorkspaceResponseRolesItemSerializer,
  WorkspacesController_updateRole: DetailWorkspaceResponseRolesItemSerializer,
  WorkspacesController_removeRole: RemoveRoleWorkspaceResponseSerializer,
  WorkspacesController_invite: InviteWorkspaceResponseSerializer,
  WorkspacesController_decide: DecideWorkspaceResponseSerializer,
  WorkspacesController_revoke: DecideWorkspaceResponseSerializer,
};
