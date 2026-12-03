import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
import { DataSource, getMetadataArgsStorage } from 'typeorm';
import { applicationEntities } from '../src/database/entities.js';
import { NumericEntity } from '../src/common/entities/base.entity.js';

type RelationInventory = Record<
  string,
  {
    entity: string;
    columns: Record<
      string,
      {
        property: string;
        pkidProperty: string;
        pkidColumn: string;
        targetTable: string;
        targetEntity: string;
        nullable: boolean;
        relation: string;
      }
    >;
  }
>;

class MetadataOnlyDataSource extends DataSource {
  async inspect(): Promise<void> {
    await this.buildMetadatas();
  }
}

const inventory: RelationInventory = JSON.parse(
  readFileSync(
    new URL('../docs/key-conversion-inventory.json', import.meta.url),
    'utf8',
  ),
);

const source = new MetadataOnlyDataSource({
  type: 'postgres',
  entities: [...applicationEntities],
  synchronize: false,
  migrationsRun: false,
});

const connect = vi.spyOn(source.driver, 'connect');

beforeAll(async () => {
  await source.inspect();
});

it('retains exactly 41 application identities without opening a database connection', () => {
  expect(connect).not.toHaveBeenCalled();
  expect(source.isInitialized).toBe(false);
  expect(source.entityMetadatas).toHaveLength(41);
  expect(
    source.entityMetadatas.map((entity) => entity.tableName).sort(),
  ).toEqual(Object.keys(inventory).sort());
  for (const entity of source.entityMetadatas) {
    expect(entity.primaryColumns.map((column) => column.databaseName)).toEqual([
      'pkid',
    ]);
    const pkid = entity.primaryColumns[0]!;
    expect(pkid.type).toBe('integer');
    expect(pkid.isGenerated).toBe(true);
    expect(pkid.generationStrategy).toBe('increment');
    const id = entity.columns.find((column) => column.propertyName === 'id')!;
    expect(id.databaseName).toBe('id');
    expect(id.type).toBe('uuid');
    expect(id.isGenerated).toBe(true);
    expect(id.generationStrategy).toBe('uuid');
    expect(entity.uniques.some((unique) => unique.columns.includes(id))).toBe(
      true,
    );
  }
  for (const Entity of applicationEntities)
    expect(new Entity()).toBeInstanceOf(NumericEntity);
});

it('retains 117 original numeric joins plus the resolution task relation', () => {
  expect(
    source.entityMetadatas.flatMap((entity) => entity.relations),
  ).toHaveLength(118);
  const currentInventory = structuredClone(inventory);
  currentInventory.tasks!.columns.related_change_request_id = {
    property: 'relatedChangeRequestId',
    pkidProperty: 'relatedChangeRequestPkid',
    pkidColumn: 'related_change_request_pkid',
    targetTable: 'change_requests',
    targetEntity: 'ChangeRequest',
    nullable: true,
    relation: 'relatedChangeRequest',
  };
  for (const [table, item] of Object.entries(currentInventory)) {
    const entity = source.entityMetadatas.find(
      (metadata) => metadata.tableName === table,
    )!;
    expect(entity.targetName).toBe(item.entity);
    expect(
      entity.relations.map((relation) => relation.propertyName).sort(),
    ).toEqual(
      Object.values(item.columns)
        .map((column) => column.relation)
        .sort(),
    );
    for (const column of Object.values(item.columns)) {
      const relation = entity.relations.find(
        (candidate) => candidate.propertyName === column.relation,
      )!;
      expect(relation.relationType).toBe('many-to-one');
      expect(relation.inverseEntityMetadata.tableName).toBe(column.targetTable);
      expect(relation.inverseEntityMetadata.targetName).toBe(
        column.targetEntity,
      );
      expect(relation.joinColumns).toHaveLength(1);
      const join = relation.joinColumns[0]!;
      expect(join.databaseName).toBe(column.pkidColumn);
      expect(join.type).toBe('integer');
      expect(join.referencedColumn?.databaseName).toBe('pkid');
      expect(join.isNullable).toBe(column.nullable);
      expect(relation.isNullable).toBe(column.nullable);
      expect(relation.onDelete).toBe('RESTRICT');
      expect(relation.isEager).toBe(false);
      expect(relation.isCascadeInsert).toBe(false);
      expect(relation.isCascadeUpdate).toBe(false);
      expect(relation.isCascadeRemove).toBe(false);
      expect(relation.isCascadeSoftRemove).toBe(false);
      expect(relation.isCascadeRecover).toBe(false);
    }
  }
});

it('declares no duplicate FK scalar, virtual UUID, RelationId or inherited accessor', () => {
  const decorators = getMetadataArgsStorage();
  for (const Entity of applicationEntities) {
    const row = new Entity();
    const item = Object.values(inventory).find(
      (candidate) => candidate.entity === Entity.name,
    )!;
    const metadata = source.getMetadata(Entity);
    expect(metadata.relationIds).toHaveLength(0);
    for (const column of Object.values(item.columns)) {
      for (const name of [column.property, column.pkidProperty]) {
        expect(name in row).toBe(false);
        expect(
          metadata.columns.some((value) => value.propertyName === name),
        ).toBe(false);
        let prototype: object | null = Entity.prototype;
        while (prototype) {
          expect(
            Object.getOwnPropertyDescriptor(prototype, name),
          ).toBeUndefined();
          const owner = prototype.constructor;
          expect(
            decorators.columns.some(
              (value) => value.target === owner && value.propertyName === name,
            ),
          ).toBe(false);
          expect(
            decorators.relationIds.some(
              (value) => value.target === owner && value.propertyName === name,
            ),
          ).toBe(false);
          prototype = Object.getPrototypeOf(prototype);
        }
      }
    }
  }
});

it('retains the three intentional scalar UUIDs that are not foreign keys', () => {
  for (const [table, property, databaseName] of [
    ['checklist_review_notes', 'noteId', 'note_id'],
    ['notifications', 'sourceEventId', 'source_event_id'],
    ['audit_events', 'resourceId', 'resource_id'],
  ]) {
    const entity = source.entityMetadatas.find(
      (metadata) => metadata.tableName === table,
    )!;
    const column = entity.columns.find(
      (candidate) => candidate.propertyName === property,
    )!;
    expect(column.databaseName).toBe(databaseName);
    expect(column.type).toBe('uuid');
    expect(column.relationMetadata).toBeUndefined();
    expect(entity.foreignKeys.some((key) => key.columns.includes(column))).toBe(
      false,
    );
  }
  expect(connect).not.toHaveBeenCalled();
});
