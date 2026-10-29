import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { DataSource } from 'typeorm';
import { applicationEntities } from '../../src/database/entities.js';
import { applicationMigrations } from '../../src/database/migrations/index.js';

export async function isolatedDatabase(): Promise<{
  source: DataSource;
  container: StartedPostgreSqlContainer;
  close: () => Promise<void>;
}> {
  const container = await new PostgreSqlContainer('postgres:18-alpine')
    .withDatabase('archkalinga_v14_test')
    .start();
  const source = new DataSource({
    type: 'postgres',
    migrationsTableName: 'typeorm_migrations',
    url: container.getConnectionUri(),
    entities: [...applicationEntities],
    migrations: [...applicationMigrations],
    synchronize: false,
    migrationsRun: false,
  });
  try {
    await source.initialize();
    await source.runMigrations({ transaction: 'all' });
  } catch (error) {
    if (source.isInitialized) await source.destroy();
    await container.stop();
    throw error;
  }
  return {
    source,
    container,
    close: async () => {
      await source.destroy();
      await container.stop();
    },
  };
}
