import { Module } from '@nestjs/common';
import { Storage } from '../common/storage/storage.js';
import { UsersModule } from '../users/users.module.js';
import { ChecklistsController } from './controllers/checklists/checklists.controller.js';
import { TaskCommentsController } from './controllers/comments/task-comments.controller.js';
import { SchedulePlanningController } from './controllers/scheduling/schedule-planning.controller.js';
import { SchedulingController } from './controllers/scheduling/scheduling.controller.js';
import { TaskAssignmentConsentController } from './controllers/tasks/task-assignment-consent.controller.js';
import { TaskCreationController } from './controllers/tasks/task-creation.controller.js';
import { TaskEditWizardController } from './controllers/tasks/task-edit-wizard.controller.js';
import { TaskStructureController } from './controllers/tasks/task-structure.controller.js';
import { TasksController } from './controllers/tasks/tasks.controller.js';
import { TaskViewsController } from './controllers/views/task-views.controller.js';
import { ChecklistsService } from './services/checklists/checklists.service.js';
import { TaskCommentsService } from './services/comments/task-comments.service.js';
import { SchedulePlanningService } from './services/scheduling/schedule-planning.service.js';
import { SchedulingService } from './services/scheduling/scheduling.service.js';
import { TaskAssignmentConsentService } from './services/tasks/task-assignment-consent.service.js';
import { TaskCreationService } from './services/tasks/task-creation.service.js';
import { TaskFormService } from './services/tasks/task-form.service.js';
import { TaskStructureService } from './services/tasks/task-structure.service.js';
import { TaskUpdateService } from './services/tasks/task-update.service.js';
import { TasksService } from './services/tasks/tasks.service.js';
import { TaskViewsService } from './services/views/task-views.service.js';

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
    SchedulingService,
    SchedulePlanningService,
    ChecklistsService,
    TaskCreationService,
    TaskUpdateService,
    TaskFormService,
    Storage,
    TasksService,
    TaskStructureService,
    TaskViewsService,
    TaskCommentsService,
  ],
})
export class TasksModule {}
