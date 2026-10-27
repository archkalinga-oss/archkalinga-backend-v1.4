import { PackageController } from "./packages/controllers/package.controller.js";
import { PackagesService } from "./packages/services/packages.service.js";
import { Storage } from "../file-storage/storage.js";
import { CollaborationController } from "./collaboration/controllers/collaboration.controller.js";
import { CollaborationService } from "./collaboration/services/collaboration.service.js";
import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module.js";
import { TasksController } from "./controllers/tasks.controller.js";
import { TaskStructureController } from "./controllers/task-structure.controller.js";
import { TaskStructureService } from "./services/task-structure.service.js";
import { TasksService } from "./services/tasks.service.js";

@Module({
  imports: [UsersModule],
  controllers: [
    PackageController,
    TasksController,
    TaskStructureController,
    CollaborationController,
  ],
  providers: [
    PackagesService,
    Storage,
    TasksService,
    TaskStructureService,
    CollaborationService,
  ],
})
export class TasksModule {}
