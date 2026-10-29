import { WorkspaceOwnershipService } from './services/ownership.service.js';
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { WorkspacesController } from './controllers/workspaces.controller.js';
import { WorkspaceMembersController } from './controllers/members.controller.js';
import { WorkspaceInvitationsController } from './controllers/invitations.controller.js';
import { WorkspacesService } from './services/workspaces.service.js';
import {
  WorkspaceMembersService,
  WorkspaceRolesService,
} from './services/members.service.js';
import { WorkspaceInvitationsService } from './services/invitations.service.js';

@Module({
  imports: [UsersModule],
  controllers: [
    WorkspacesController,
    WorkspaceMembersController,
    WorkspaceInvitationsController,
  ],
  providers: [
    WorkspaceOwnershipService,
    WorkspacesService,
    WorkspaceMembersService,
    WorkspaceRolesService,
    WorkspaceInvitationsService,
  ],
})
export class WorkspacesModule {}
