import { TaskAssignmentConsentService } from './services/updates/task-assignment-consent.service.js';
import { TaskAssignmentConsentController } from './controllers/tasks/task-assignment-consent.controller.js';
import { TaskEditWizardController } from './controllers/creation/task-edit-wizard.controller.js';
import { taskProviders } from './providers/task-providers.js';
import { TaskCommentsController } from './controllers/comments/task-comments.controller.js';
import { TaskCommentsService } from './services/comments/task-comments.service.js';
import { SchedulingController } from './controllers/scheduling/scheduling.controller.js';
import { SchedulePlanningController } from './controllers/scheduling/schedule-planning.controller.js';
import { SchedulingService } from './services/scheduling/scheduling.service.js';
import { SchedulePlanningService } from './services/scheduling/schedule-planning.service.js';
import { ChecklistsController } from './controllers/checklists/checklists.controller.js';
import { ChecklistsService } from './services/checklists/checklists.service.js';
import { TaskCreationController } from './controllers/creation/task-creation.controller.js';
import { TaskSubmissionService } from './services/creation/task-submission.service.js';
import { Storage } from '../common/storage/storage.js';
import { TaskViewsController } from './controllers/views/task-views.controller.js';
import { TaskViewsService } from './services/views/task-views.service.js';
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { TasksController } from './controllers/tasks/tasks.controller.js';
import { TaskStructureController } from './controllers/structure/task-structure.controller.js';
import { TaskStructureService } from './services/structure/task-structure.service.js';
import { TasksService } from './services/tasks.service.js';

@Module({
  imports: [UsersModule],
  controllers: [
    TaskAssignmentConsentController,
    SchedulingController,
    SchedulePlanningController,
    ChecklistsController,
    TaskCreationController,
    TaskEditWizardController,
    TasksController,
    TaskStructureController,
    TaskViewsController,
    TaskCommentsController,
  ],
  providers: [
    TaskAssignmentConsentService,
    ...taskProviders,
    SchedulingService,
    SchedulePlanningService,
    ChecklistsService,
    TaskSubmissionService,
    Storage,
    TasksService,
    TaskStructureService,
    TaskViewsService,
    TaskCommentsService,
  ],
})
export class TasksModule {}
