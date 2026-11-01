import { Module } from '@nestjs/common';
import { Storage } from '../common/storage/storage.js';
import { UsersModule } from '../users/users.module.js';
import { DocumentsService } from './services/documents.service.js';
import { DocumentsController } from './controllers/documents.controller.js';
import { DocumentFilesController } from './controllers/document-files.controller.js';

@Module({
  imports: [UsersModule],
  controllers: [DocumentsController, DocumentFilesController],
  providers: [Storage, DocumentsService],
  exports: [DocumentsService],
})
export class DocumentsModule {}
