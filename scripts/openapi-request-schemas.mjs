import ts from 'typescript';

export function createRequestSchemas(
  classes,
  { call, literal, richDescription, aliases = new Map() },
) {
  const schemas = {};
  const pending = new Set();
  const reference = (name) => {
    const key = `Request${name}`;
    if (!schemas[key] && !pending.has(name)) {
      pending.add(name);
      schemas[key] = objectSchema(name);
      pending.delete(name);
    }
    return { $ref: `#/components/schemas/${key}` };
  };
  function typeSchema(node) {
    if (!node) return {};
    if (ts.isArrayTypeNode(node))
      return { type: 'array', items: typeSchema(node.elementType) };
    if (ts.isUnionTypeNode(node)) {
      const variants = node.types.filter(
        (item) =>
          item.kind !== ts.SyntaxKind.UndefinedKeyword &&
          !(
            ts.isLiteralTypeNode(item) &&
            item.literal.kind === ts.SyntaxKind.NullKeyword
          ),
      );
      return variants.length === 1
        ? typeSchema(variants[0])
        : { anyOf: variants.map(typeSchema) };
    }
    if (ts.isLiteralTypeNode(node)) {
      if (node.literal.kind === ts.SyntaxKind.NullKeyword)
        return { type: 'null' };
      const value = literal(node.literal);
      return { type: typeof value, enum: [value] };
    }
    if (ts.isTypeReferenceNode(node)) {
      const name = node.typeName.getText();
      if (classes.has(name)) return reference(name);
      if (name === 'Array')
        return { type: 'array', items: typeSchema(node.typeArguments[0]) };
      if (name === 'JsonValue') return {};
      if (aliases.has(name)) return typeSchema(aliases.get(name));
      throw new Error(`Undocumented request type: ${name}`);
    }
    if (ts.isTypeLiteralNode(node)) return membersSchema(node.members);
    const types = new Map([
      [ts.SyntaxKind.StringKeyword, 'string'],
      [ts.SyntaxKind.NumberKeyword, 'number'],
      [ts.SyntaxKind.BooleanKeyword, 'boolean'],
    ]);
    if (types.has(node.kind)) return { type: types.get(node.kind) };
    throw new Error(`Unsupported request type: ${node.getText()}`);
  }
  function properties(name, seen = new Set()) {
    if (seen.has(name)) throw new Error(`Circular DTO inheritance: ${name}`);
    seen.add(name);
    const node = classes.get(name);
    if (!node) throw new Error(`Missing request DTO: ${name}`);
    const parent = node.heritageClauses
      ?.flatMap((clause) => clause.types)
      .find(Boolean)?.expression;
    const partial =
      parent &&
      ts.isCallExpression(parent) &&
      parent.expression.getText() === 'PartialType';
    if (parent && ts.isCallExpression(parent) && !partial)
      throw new Error(`Unsupported mapped DTO: ${parent.getText()}`);
    const result = parent
      ? properties(
          partial ? parent.arguments[0].getText() : parent.getText(),
          seen,
        )
      : new Map();
    if (partial)
      for (const value of result.values()) {
        value.required = false;
        delete value.schema.default;
      }
    for (const member of node.members) {
      if (!ts.isPropertyDeclaration(member)) continue;
      const name = member.name.getText();
      const inherited = result.get(name);
      const decorators = ts.canHaveDecorators(member)
        ? (ts.getDecorators(member) ?? [])
        : [];
      if (!decorators.length && !inherited) continue;
      let schema = inherited
        ? structuredClone(inherited.schema)
        : typeSchema(member.type);
      const inheritedNullable =
        schema.anyOf?.length === 2 && schema.anyOf[1].type === 'null';
      if (inheritedNullable) schema = structuredClone(schema.anyOf[0]);
      const custom = call(member, 'Validate');
      if (custom?.arguments[0]?.getText() === 'TaskDescriptionValidator') {
        schema = structuredClone(richDescription);
        // A validator describes accepted values; defaults come from the DTO itself.
        if (!member.initializer) delete schema.default;
      }
      const array = call(member, 'IsArray') || schema.type === 'array';
      const target = array ? (schema.items ??= {}) : schema;
      if (array) schema.type = 'array';
      for (const [decorator, type] of [
        ['IsString', 'string'],
        ['IsEmail', 'string'],
        ['IsUUID', 'string'],
        ['IsDateString', 'string'],
        ['IsTimeZone', 'string'],
        ['IsInt', 'integer'],
        ['IsNumber', 'number'],
        ['IsBoolean', 'boolean'],
      ]) {
        if (call(member, decorator)) target.type = type;
      }
      if (call(member, 'IsUUID')) target.format = 'uuid';
      if (call(member, 'IsEmail')) target.format = 'email';
      if (call(member, 'IsDateString')) target.format = 'date-time';
      const enumeration = call(member, 'IsIn');
      if (enumeration) {
        delete target.anyOf;
        target.enum = literal(enumeration.arguments[0]);
      }
      for (const [decorator, key] of [
        ['Min', 'minimum'],
        ['Max', 'maximum'],
        ['MinLength', 'minLength'],
        ['MaxLength', 'maxLength'],
        ['ArrayMaxSize', 'maxItems'],
        ['ArrayMinSize', 'minItems'],
      ]) {
        const constraint = call(member, decorator);
        if (constraint)
          (decorator.startsWith('Array') ? schema : target)[key] = literal(
            constraint.arguments[0],
          );
      }
      const length = call(member, 'Length');
      if (length) {
        target.minLength = literal(length.arguments[0]);
        target.maxLength = literal(length.arguments[1]);
      }
      if (call(member, 'IsPositive')) target.exclusiveMinimum = 0;
      if (call(member, 'ArrayUnique')) schema.uniqueItems = true;
      const pattern = call(member, 'Matches')?.arguments[0];
      if (pattern) target.type = 'string';
      if (pattern && ts.isRegularExpressionLiteral(pattern)) {
        const text = pattern.getText();
        target.pattern = text.slice(1, text.lastIndexOf('/'));
        if (
          target.format === 'date-time' &&
          /\\d\{4\}.*\\d\{2\}/.test(target.pattern)
        )
          target.format = 'date';
      }
      const initial = literal(member.initializer);
      if (initial !== undefined) schema.default = initial;
      const condition = call(member, 'ValidateIf')?.arguments[0]?.getText();
      const skipNull = condition && /!==?\s*null/.test(condition);
      const conditionalOptional =
        condition && (!skipNull || /!==?\s*undefined/.test(condition));
      const optional = Boolean(
        call(member, 'IsOptional') ||
        conditionalOptional ||
        initial !== undefined,
      );
      let required = inherited?.required ?? !optional;
      if (decorators.length)
        required = Boolean(call(member, 'IsDefined')) || !optional;
      if (call(member, 'IsOptional') || skipNull || inheritedNullable)
        schema = { anyOf: [schema, { type: 'null' }] };
      const mode = condition?.match(/\.mode\s*===\s*['"]([^'"]+)['"]/);
      if (mode) schema.description = `Required when mode is ${mode[1]}.`;
      const annotation = call(
        member,
        'ApiProperty',
      )?.arguments[0]?.properties?.find(
        (property) => property.name?.getText() === 'description',
      )?.initializer;
      if (annotation) schema.description = literal(annotation);
      result.set(name, { schema, required });
    }
    // Constructor defaults are part of the actual transformed DTO.
    for (const member of node.members.filter(ts.isConstructorDeclaration)) {
      for (const statement of member.body?.statements ?? []) {
        const expression =
          ts.isExpressionStatement(statement) && statement.expression;
        if (
          !expression ||
          !ts.isBinaryExpression(expression) ||
          expression.operatorToken.kind !== ts.SyntaxKind.EqualsToken ||
          !ts.isPropertyAccessExpression(expression.left)
        )
          continue;
        const property = result.get(expression.left.name.text);
        const value = literal(expression.right);
        if (property && value !== undefined) {
          property.schema.default = value;
          property.required = false;
        }
      }
    }
    return result;
  }
  function membersSchema(members) {
    const result = {
      type: 'object',
      properties: {},
      additionalProperties: false,
    };
    const required = [];
    for (const member of members) {
      if (!ts.isPropertySignature(member)) continue;
      result.properties[member.name.getText()] = typeSchema(member.type);
      if (!member.questionToken) required.push(member.name.getText());
    }
    if (required.length) result.required = required;
    return result;
  }
  function objectSchema(name) {
    const fields = properties(name);
    const result = {
      type: 'object',
      properties: Object.fromEntries(
        [...fields].map(([key, value]) => [key, value.schema]),
      ),
      additionalProperties: false,
    };
    const required = [...fields]
      .filter(([, value]) => value.required)
      .map(([name]) => name);
    if (required.length) result.required = required;
    return result;
  }
  return { schemas, reference, properties, typeSchema };
}
