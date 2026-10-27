import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module.js";
import { SchedulingController } from "./controllers/scheduling.controller.js";
import { SchedulingService } from "./services/scheduling.service.js";
import { SchedulePlanningController } from "./controllers/schedule-planning.controller.js";
import { SchedulePlanningService } from "./services/schedule-planning.service.js";

@Module({
  imports: [UsersModule],
  controllers: [SchedulingController, SchedulePlanningController],
  providers: [SchedulingService, SchedulePlanningService],
})
export class SchedulingModule {}
