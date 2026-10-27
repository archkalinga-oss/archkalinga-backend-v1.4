import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { createDataSource } from "../dist/database/data-source.js";

const root = new URL("../", import.meta.url).pathname;

const meanings = JSON.parse(
  readFileSync(join(root, "docs/table-row-purposes.json"), "utf8"),
);

const files = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(directory, entry.name))
      : entry.name.endsWith(".entity.ts")
        ? [join(directory, entry.name)]
        : [],
  );

const locations = new Map(
  files(join(root, "src")).map((file) => {
    const text = readFileSync(file, "utf8");
    return [
      text.match(/@Entity\(\{ name: ['"]([^'"]+)/)?.[1],
      relative(root, file),
    ];
  }),
);

const source = createDataSource({ POSTGRES_DB: "archkalinga_v14" });

await source.buildMetadatas(); // Build metadata only; never initialize/connect to a database.

if (source.entityMetadatas.length !== 41 || Object.keys(meanings).length !== 41)
  throw new Error("Expected 41 application tables");

let output =
  "# Module and table map\n\nOne row has one authoritative writable owner. There are 41 application entities/tables; public.typeorm_migrations is migration bookkeeping and is excluded. Explicit join entities prevent implicit TypeORM tables.\n\nEach table uses internal numeric pkid plus the unchanged unique public UUID id. Physical relationship columns are numeric *_pkid. Each entity declares only the named relation (for example reportee), without scalar FK properties or VirtualColumns. Select reportee.id/reportee.pkid explicitly when needed and map public UUID response fields at the boundary. ORM joins target pkid; reviewed SQL separately retains all composite tenant constraints. No eager loading, cascade writes or synchronization is enabled. The 41 explicit *_uuid_rows views are read-only query projections, not extra application tables or writable storage.\n\n| Module / entity | Table | One row means | Relationships (foreign-key targets) |\n| --- | --- | --- | --- |\n";

for (const [table, meaning] of Object.entries(meanings)) {
  const entity = source.entityMetadatas.find(
    (metadata) => metadata.tableName === table,
  );
  if (!entity) throw new Error(`Missing ${table}`);
  const file = locations.get(table);
  if (!file) throw new Error(`Missing entity file for ${table}`);
  const module = file.split("/")[1];
  const relationships = entity.foreignKeys.map(
    (key) =>
      `${key.columns.map((column) => column.databaseName).join("+")} → ${key.referencedEntityMetadata.tableName}(${key.referencedColumns.map((column) => column.databaseName).join("+")})`,
  );
  output += `| [${module}/${entity.targetName}](../${file}) | \`${table}\` | ${meaning} | ${relationships.length ? relationships.map((value) => "`" + value + "`").join("; ") : "No foreign key; root account identity."} |\n`;
}

output +=
  "\nUsers, workspaces and projects provide account/membership/role/invitation foundations. Tasks/checklists and scheduling operate execution and immutable calculations; documents and change requests preserve distinct definition/file/evidence/review lifecycles. Saved request results, audit, delivery and notifications support those four areas. No inherited table is import/reporting-only, so excluding those features does not delete supporting tables.\n\nSee source-model-audit.md for each column/default/check and original SQL ownership details, migration-mapping.md for ledger adoption limits, and progress.md for runtime verification.\n";

writeFileSync(join(root, "docs/module-table-map.md"), output);

console.log(
  "Mapped 41 tables with explicit row meanings and foreign-key relationships; no database connection.",
);
