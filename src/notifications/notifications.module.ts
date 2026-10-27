import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module.js";
import { NotificationsController } from "./controllers/notifications.controller.js";
import { NotificationsService } from "./services/notifications.service.js";

@Module({
  imports: [UsersModule],
  controllers: [NotificationsController],
  providers: [NotificationsService],
})
export class NotificationsModule {}
