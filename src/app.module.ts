import { SchedulingModule } from './scheduling/scheduling.module.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module.js';
import { UsersModule } from './users/users.module.js';
import { WorkspacesModule } from './workspaces/workspaces.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { TasksModule } from './tasks/tasks.module.js';
import { ChecklistsModule } from './checklists/checklists.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { ChangeRequestsModule } from './change-requests/change-requests.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  controllers: [HealthController],
  imports: [
    DatabaseModule,
    SchedulingModule,
    UsersModule,
    WorkspacesModule,
    ProjectsModule,
    TasksModule,
    ChecklistsModule,
    DocumentsModule,
    ChangeRequestsModule,
    NotificationsModule,
  ],
})
export class AppModule {}
