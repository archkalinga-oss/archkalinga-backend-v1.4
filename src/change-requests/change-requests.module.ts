import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { Storage } from '../common/storage/storage.js';
import { ChangeRequestsService } from './services/change-requests.service.js';
import { ChangeRequestFilesService } from './services/change-request-files.service.js';
import { ChangeRequestsController } from './controllers/change-requests.controller.js';
import { ChangeRequestFilesController } from './controllers/change-request-files.controller.js';

@Module({
  imports: [UsersModule],
  controllers: [ChangeRequestsController, ChangeRequestFilesController],
  providers: [Storage, ChangeRequestsService, ChangeRequestFilesService],
  exports: [ChangeRequestsService],
})
export class ChangeRequestsModule {}
