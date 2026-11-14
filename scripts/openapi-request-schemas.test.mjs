import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { createRequestSchemas } from './openapi-request-schemas.mjs';

function schemas(
  source,
  richDescription = { type: 'string', maxLength: 20000 },
) {
  const parsed = ts.createSourceFile(
    'fixture.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const classes = new Map(
    parsed.statements
      .filter(ts.isClassDeclaration)
      .map((node) => [node.name.text, node]),
  );
  const call = (node, name) =>
    (ts.getDecorators(node) ?? []).find(
      (item) =>
        ts.isCallExpression(item.expression) &&
        item.expression.expression.getText() === name,
    )?.expression;
  const literal = (node) => {
    if (!node) return undefined;
    if (ts.isStringLiteral(node)) return node.text;
    if (ts.isNumericLiteral(node)) return Number(node.text);
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
    if (node.kind === ts.SyntaxKind.NullKeyword) return null;
    return undefined;
  };
  return createRequestSchemas(classes, {
    call,
    literal,
    richDescription,
  });
}

test('documents inherited validation, stricter overrides and constructor defaults', () => {
  const api = schemas(`
    class Base { @IsString() @Length(1, 128) password!: string; @IsInt() @Min(1) limit = 50; }
    class Signup extends Base { @Length(12, 128) declare password: string; constructor() { super(); this.limit = 100; } }
  `);
  api.reference('Signup');
  const result = api.schemas.RequestSignup;
  assert.deepEqual(result.required, ['password']);
  assert.equal(result.properties.password.minLength, 12);
  assert.equal(result.properties.limit.default, 100);
  assert.equal(result.additionalProperties, false);
});

test('keeps nested DTO arrays, UUID item validation and nullable optional values distinct', () => {
  const api = schemas(`
    class Entry { @IsString() title!: string; }
    class Wizard {
      @IsArray() @ArrayMaxSize(3) @ValidateNested({each:true}) entries!: Entry[];
      @IsArray() @IsUUID(undefined, {each:true}) users!: string[];
      @IsOptional() @IsString() description?: string | null;
    }
  `);
  api.reference('Wizard');
  const result = api.schemas.RequestWizard;
  assert.deepEqual(result.properties.entries.items, {
    $ref: '#/components/schemas/RequestEntry',
  });
  assert.equal(result.properties.entries.maxItems, 3);
  assert.equal(result.properties.users.items.format, 'uuid');
  assert.equal(result.properties.users.format, undefined);
  assert.deepEqual(result.properties.description.anyOf, [
    { type: 'string' },
    { type: 'null' },
  ]);
  assert.deepEqual(result.required, ['entries', 'users']);
});

test('mapped partial updates keep inherited fields optional and revision checks required', () => {
  const api = schemas(`
    class Definition { @IsString() name = "Draft"; }
    class Update extends PartialType(Definition, {skipNullProperties:false}) { @IsInt() @Min(1) expectedRevision!: number; }
  `);
  api.reference('Update');
  assert.deepEqual(api.schemas.RequestUpdate.required, ['expectedRevision']);
  assert.equal(api.schemas.RequestUpdate.properties.name.type, 'string');
  assert.equal(api.schemas.RequestUpdate.properties.name.default, undefined);
  api.reference('Definition');
  assert.equal(api.schemas.RequestDefinition.properties.name.default, 'Draft');
});

test('new DTO fields change the exported request contract and unknown types fail closed', () => {
  const before = schemas('class Input { @IsString() title!: string; }');
  const after = schemas(
    'class Input { @IsString() title!: string; @IsUUID() projectId!: string; }',
  );
  before.reference('Input');
  after.reference('Input');
  assert.notDeepEqual(before.schemas, after.schemas);
  assert.equal(after.schemas.RequestInput.properties.projectId.format, 'uuid');
  assert.throws(
    () =>
      schemas('class Input { @ValidateNested() data!: MissingDto; }').reference(
        'Input',
      ),
    /Undocumented request type/,
  );
});

test('nullable required scheduling fields remain required while omission guards stay optional', () => {
  const api = schemas(`
    class Schedule {
      @ValidateIf((_object, value) => value !== null) @IsUUID() parentId!: string | null;
      @ValidateIf((_object, value) => value !== undefined) @IsString() reason?: string;
    }
  `);
  api.reference('Schedule');
  assert.deepEqual(api.schemas.RequestSchedule.required, ['parentId']);
  assert.deepEqual(api.schemas.RequestSchedule.properties.parentId.anyOf, [
    { type: 'string', format: 'uuid' },
    { type: 'null' },
  ]);
});

test('does not copy creation defaults from a rich-text validator into an explicit patch DTO', () => {
  const api = schemas(
    `
    class Creation { @Validate(TaskDescriptionValidator) description = ''; }
    class Edit { @ValidateIf((_object, value) => value !== undefined) @Validate(TaskDescriptionValidator) declare description?: JsonValue; }
  `,
    { type: 'string', default: '' },
  );
  api.reference('Creation');
  api.reference('Edit');
  assert.equal(api.schemas.RequestCreation.properties.description.default, '');
  assert.equal(
    Object.hasOwn(api.schemas.RequestEdit.properties.description, 'default'),
    false,
  );
  assert.equal(api.schemas.RequestEdit.required, undefined);
});
