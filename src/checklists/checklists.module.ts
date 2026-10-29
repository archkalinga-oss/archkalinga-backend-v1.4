import { Module } from '@nestjs/common';
import { ChecklistsController } from './controllers/checklists.controller.js';
import { ChecklistsService } from './services/checklists.service.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [UsersModule],
  controllers: [ChecklistsController],
  providers: [ChecklistsService],
})
export class ChecklistsModule {}
