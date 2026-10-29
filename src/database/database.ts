import {
  Injectable,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { type EntityManager } from 'typeorm';
import { createDataSource } from './data-source.js';

@Injectable()
export class Database implements OnModuleInit, OnModuleDestroy {
  readonly dataSource = createDataSource();

  async onModuleInit(): Promise<void> {
    await this.dataSource.initialize();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.dataSource.isInitialized) await this.dataSource.destroy();
  }

  transaction<T>(
    operation: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction(operation);
  }
}
