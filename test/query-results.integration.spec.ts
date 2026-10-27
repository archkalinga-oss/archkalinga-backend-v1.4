import "reflect-metadata";
import { afterAll, beforeAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { queryRows } from "../src/database/query.js";
import { isolatedDatabase } from "./support/isolated-database.js";

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

beforeAll(async () => {
  database = await isolatedDatabase();
});

afterAll(async () => {
  await database?.close();
});

it("normalizes real TypeORM PostgreSQL SELECT/INSERT/UPDATE/DELETE RETURNING results into row objects", async () => {
  const id = randomUUID();
  await database.source.transaction(async (manager) => {
    const inserted = await queryRows<{ id: string; revision: number }>(
      manager,
      "insert into users(id,email,display_name,password_hash) values($1,$2,$3,$4) returning id,revision",
      [id, `${id}@example.test`, "Before", "unused"],
    );
    expect(inserted).toEqual([{ id, revision: 1 }]);
    expect(
      await queryRows<{ display_name: string }>(
        manager,
        "select display_name from users where id=$1",
        [id],
      ),
    ).toEqual([{ display_name: "Before" }]);
    const updated = await queryRows<{
      id: string;
      display_name: string;
      revision: number;
    }>(
      manager,
      "update users set display_name=$1,revision=revision+1 where id=$2 returning id,display_name,revision",
      ["After", id],
    );
    expect(updated).toEqual([{ id, display_name: "After", revision: 2 }]);
    expect(
      await queryRows(
        manager,
        "update users set display_name=$1 where id=$2 returning id",
        ["Absent", randomUUID()],
      ),
    ).toEqual([]);
    expect(
      await queryRows<{ id: string }>(
        manager,
        "delete from users where id=$1 returning id",
        [id],
      ),
    ).toEqual([{ id }]);
    expect(
      await queryRows(manager, "select id from users where id=$1", [id]),
    ).toEqual([]);
  });
});
