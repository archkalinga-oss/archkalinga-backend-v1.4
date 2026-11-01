import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module.js';
import { UsersModule } from './users/users.module.js';
import { WorkspacesModule } from './workspaces/workspaces.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { TasksModule } from './tasks/tasks.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { ChangeRequestsModule } from './change-requests/change-requests.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { HealthController } from './common/http/health.controller.js';

@Module({
  controllers: [HealthController],
  imports: [
    DatabaseModule,
    UsersModule,
    WorkspacesModule,
    ProjectsModule,
    TasksModule,
    DocumentsModule,
    ChangeRequestsModule,
    NotificationsModule,
  ],
})
export class AppModule {}
