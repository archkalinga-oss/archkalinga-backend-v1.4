import "reflect-metadata";
import "dotenv/config";
import { DataSource, type DataSourceOptions } from "typeorm";
import { applicationEntities } from "./entities.js";
import { applicationMigrations } from "./migrations/index.js";

export function databaseOptions(
  source: NodeJS.ProcessEnv = process.env,
): DataSourceOptions {
  const candidate = source.POSTGRES_HOST || source.PGHOST;
  const hostIsUrl = Boolean(
    candidate && /^[a-z][a-z0-9+.-]*:\/\//i.test(candidate),
  );
  const url =
    source.DATABASE_URL ||
    source.DATABASE_PUBLIC_URL ||
    (hostIsUrl ? candidate : undefined);
  const database = url
    ? new URL(url).pathname.slice(1)
    : source.POSTGRES_DB || source.PGDATABASE || "archkalinga_v14";
  if (!/^archkalinga_v14(?:_[a-zA-Z0-9_-]+)?$/.test(database))
    throw new Error("V14_DATABASE_REQUIRED");
  const port = Number(source.POSTGRES_PORT || source.PGPORT || 5432);
  const poolSize = Number(source.POSTGRES_POOL_SIZE ?? 20);
  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !Number.isInteger(poolSize) ||
    poolSize < 1
  )
    throw new Error("INVALID_DATABASE_CONFIGURATION");
  return {
    type: "postgres",
    ...(url
      ? { url }
      : {
          host: candidate || "127.0.0.1",
          port,
          username: source.POSTGRES_USER || source.PGUSER,
          password: source.POSTGRES_PASSWORD || source.PGPASSWORD,
          database,
        }),
    ssl: source.POSTGRES_SSL === "true" ? { rejectUnauthorized: true } : false,
    poolSize,
    entities: [...applicationEntities],
    migrations: [...applicationMigrations],
    migrationsTableName: "typeorm_migrations",
    synchronize: false,
    migrationsRun: false,
    logging: false,
  };
}

export function createDataSource(
  source: NodeJS.ProcessEnv = process.env,
): DataSource {
  return new DataSource(databaseOptions(source));
}
