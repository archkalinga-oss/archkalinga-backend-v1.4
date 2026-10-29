import { ConfigurationController } from './controllers/configuration.controller.js';
import { ClassificationsService } from './services/classifications.service.js';
import { StatusesService } from './services/statuses.service.js';
import { ProjectOwnershipService } from './services/ownership.service.js';
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { ProjectsController } from './controllers/projects.controller.js';
import { ProjectMembersController } from './controllers/members.controller.js';
import { ProjectInvitationsController } from './controllers/invitations.controller.js';
import { ProjectsService } from './services/projects.service.js';
import {
  ProjectMembersService,
  ProjectRolesService,
} from './services/members.service.js';
import { ProjectInvitationsService } from './services/invitations.service.js';

@Module({
  imports: [UsersModule],
  controllers: [
    ConfigurationController,
    ProjectsController,
    ProjectMembersController,
    ProjectInvitationsController,
  ],
  providers: [
    ClassificationsService,
    StatusesService,
    ProjectOwnershipService,
    ProjectsService,
    ProjectMembersService,
    ProjectRolesService,
    ProjectInvitationsService,
  ],
})
export class ProjectsModule {}
