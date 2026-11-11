import { taskSerializerGroup } from './task-serializer-path.mjs';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { addCodeSpacing } from './code-spacing.mjs';

const root = new URL('../', import.meta.url).pathname;

const contract = JSON.parse(
  readFileSync(join(root, 'docs/api-contract-baseline.json'), 'utf8'),
);

const schemas = contract.components.schemas;

const check = process.argv.includes('--check');

const pascal = (value) =>
  value
    .replace(/[^a-zA-Z0-9]+([a-zA-Z0-9])/g, (_all, next) => next.toUpperCase())
    .replace(/^./, (first) => first.toUpperCase());

const kebab = (value) =>
  value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

const modules = {
  Health: 'common',
  Otp: 'users',
  Session: 'users',
  Account: 'users',
  Profile: 'users',
  Workspaces: 'workspaces',
  WorkspacesMembers: 'workspaces',
  Projects: 'projects',
  ProjectsMembers: 'projects',
  Configuration: 'projects',
  Work: 'tasks',
  Structure: 'tasks',
  Checklist: 'tasks',
  TaskCreation: 'tasks',
  TaskEditWizard: 'tasks',
  TaskAssignmentConsent: 'tasks',
  Collaboration: 'tasks',
  Documents: 'documents',
  Scheduling: 'tasks',
  ScheduleItems: 'tasks',
  SchedulePlanning: 'tasks',
  ChangeRequests: 'change-requests',
  ChangeRequestFiles: 'change-requests',
  Notifications: 'notifications',
};

const subjects = {
  Health: 'Health',
  Otp: 'TwoFactor',
  Session: 'Session',
  Account: 'Account',
  Profile: 'UserProfile',
  Workspaces: 'Workspace',
  WorkspacesMembers: 'WorkspaceMember',
  Projects: 'Project',
  ProjectsMembers: 'ProjectMember',
  Configuration: 'ProjectClassification',
  Work: 'Task',
  Structure: 'TaskStructure',
  Checklist: 'Checklist',
  TaskCreation: 'TaskSubmission',
  Collaboration: 'Task',
  Documents: 'Document',
  Scheduling: 'Schedule',
  ScheduleItems: 'ScheduleItem',
  SchedulePlanning: 'ProjectPlanning',
  ChangeRequests: 'ChangeRequest',
  ChangeRequestFiles: 'ChangeRequestFile',
  Notifications: 'Notification',
};

const names = {
  TaskCreationController_createTask: 'CreateTaskSubmissionResponseSerializer',
  TaskEditWizardController_getTaskForm: 'TaskFormResponseSerializer',
  ApiError: 'ApiErrorResponseSerializer',
  WorkController_detail: 'TaskResponseSerializer',
  WorkController_workflow: 'ChecklistActionResponseSerializer',
  ProfileController_me: 'CurrentUserResponseSerializer',
  ProfileController_users: 'UserDirectoryResponseSerializer',
  ProfileController_discovery: 'DiscoverWorkspaceMembersResponseSerializer',
};

const objects = new Map();

const definitionsByShape = new Map();

function canonicalShape(value, key = '') {
  if (Array.isArray(value))
    return JSON.stringify(
      key === 'required'
        ? [...value].sort()
        : value.map((child) => JSON.parse(canonicalShape(child))),
    );
  if (value && typeof value === 'object')
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(
        ([name, child]) =>
          `${JSON.stringify(name)}:${canonicalShape(child, name)}`,
      )
      .join(',')}}`;
  return JSON.stringify(value);
}

function moduleFor(name) {
  const prefix = name.split('Controller_')[0];
  return modules[prefix] ?? 'common';
}

function nameFor(name) {
  if (names[name]) return names[name];
  const [prefix, action] = name.split('Controller_');
  return `${pascal(action ?? prefix)}${subjects[prefix] ?? pascal(prefix)}ResponseSerializer`;
}

function collect(schema, key, module, className) {
  if (!schema || typeof schema !== 'object' || schema.$ref) return;
  if (
    schema.type === 'object' &&
    schema.properties &&
    Object.keys(schema.properties).length
  ) {
    for (const property of Object.keys(schema.properties))
      if (
        /pkid$/i.test(property) ||
        [
          'passwordHash',
          'refreshTokenHash',
          'resetTokenHash',
          'verificationTokenHash',
          'encryptedToken',
        ].includes(property)
      )
        throw new Error(
          `Private property cannot be allowlisted: ${key}.${property}`,
        );
    if (
      module === 'tasks' &&
      Object.keys(schema.properties).sort().join(',') === 'displayName,id'
    )
      className = 'PublicTaskUserSerializer';
    if (
      module === 'users' &&
      Object.keys(schema.properties).sort().join(',') ===
        'accessToken,csrfToken,expiresIn'
    )
      className = 'SessionTokensSerializer';
    const shapeKey = `${module}:${canonicalShape(schema)}`;
    let definition = definitionsByShape.get(shapeKey);
    if (!definition) {
      definition = {
        key,
        module,
        className,
        schema,
        file: `src/${module}/serializers/${module === 'tasks' ? taskSerializerGroup(className) + '/' : ''}${kebab(className)}.ts`,
      };
      definitionsByShape.set(shapeKey, definition);
    }
    objects.set(key, definition);
    for (const [name, child] of Object.entries(schema.properties))
      collect(
        child,
        `${key}.properties.${name}`,
        module,
        `${className.replace(/Serializer$/, '')}${pascal(name)}Serializer`,
      );
  }
  if (schema.items)
    collect(
      schema.items,
      `${key}.items`,
      module,
      `${className.replace(/Serializer$/, '')}ItemSerializer`,
    );
  const objectVariants = (schema.anyOf ?? []).filter(
    (child) => child.type === 'object',
  );
  for (const [index, child] of (schema.anyOf ?? []).entries()) {
    let childName = `${className.replace(/Serializer$/, '')}Variant${index + 1}Serializer`;
    if (objectVariants.length === 1 && child.type === 'object')
      childName = className;
    if (key === 'CollaborationController_view')
      childName = child.properties?.cardKind
        ? 'BoardViewResponseSerializer'
        : 'TreeViewResponseSerializer';
    if (key === 'SessionController_login')
      childName = child.properties?.accessToken
        ? 'SessionTokensSerializer'
        : 'SessionOtpChallengeSerializer';
    if (key === 'WorkController_workflow')
      childName = child.properties?.taskProgress
        ? 'ChecklistActionResultSerializer'
        : 'ChecklistActionReplaySerializer';
    if (key === 'SchedulingController_gantt')
      childName = child.properties?.algorithmVersion
        ? 'CalculatedGanttResponseSerializer'
        : 'UncalculatedGanttResponseSerializer';
    collect(child, `${key}.anyOf.${index}`, module, childName);
  }
}

const reachable = new Set(['ApiError']);

function references(schema) {
  if (!schema || typeof schema !== 'object') return;
  if (schema.$ref) {
    const name = schema.$ref.replace('#/components/schemas/', '');
    if (!reachable.has(name)) {
      reachable.add(name);
      references(schemas[name]);
    }
  }
  for (const child of Object.values(schema)) {
    if (Array.isArray(child)) child.forEach(references);
    else if (child && typeof child === 'object') references(child);
  }
}

references(schemas.ApiError);

for (const path of Object.values(contract.paths))
  for (const operation of Object.values(path)) {
    for (const [status, response] of Object.entries(operation.responses ?? {}))
      if (Number(status) >= 200 && Number(status) < 300)
        references(response.content?.['application/json']?.schema);
  }

for (const name of reachable)
  if (!['JsonValue', '__schema0', '__schema1'].includes(name))
    collect(schemas[name], name, moduleFor(name), nameFor(name));

function refName(schema) {
  return schema.$ref?.replace('#/components/schemas/', '');
}

function objectChild(schema, key) {
  if (schema.$ref) return objects.get(refName(schema));
  if (schema.type === 'object') return objects.get(key);
  if (schema.type === 'array') return objectChild(schema.items, `${key}.items`);
  const variants = (schema.anyOf ?? [])
    .map((child, index) => objectChild(child, `${key}.anyOf.${index}`))
    .filter(Boolean);
  return variants.length === 1 ? variants[0] : undefined;
}

function typeFor(schema, key, imports) {
  if (schema.$ref) {
    const name = refName(schema),
      object = objects.get(name);
    if (object) {
      imports.set(object.className, object.file);
      return object.className;
    }
    return 'JsonValue';
  }
  if (schema.anyOf)
    return [
      ...new Set(
        schema.anyOf.map((child, index) =>
          typeFor(child, `${key}.anyOf.${index}`, imports),
        ),
      ),
    ].join(' | ');
  if (schema.type === 'array')
    return `Array<${typeFor(schema.items, `${key}.items`, imports)}>`;
  if (schema.type === 'object') {
    const object = objects.get(key);
    if (object) {
      imports.set(object.className, object.file);
      return object.className;
    }
    return 'Record<string, JsonValue>';
  }
  if (schema.enum)
    return schema.enum.map((value) => JSON.stringify(value)).join(' | ');
  return (
    {
      null: 'null',
      string: 'string',
      number: 'number',
      integer: 'number',
      boolean: 'boolean',
    }[schema.type] ?? 'JsonValue'
  );
}

function importPath(from, to) {
  let path = relative(dirname(from), to)
    .replace(/\\/g, '/')
    .replace(/\.ts$/, '.js');
  return path.startsWith('.') ? path : `./${path}`;
}

const outputs = new Map();

const definitions = [...definitionsByShape.values()];

for (const object of definitions) {
  const imports = new Map(),
    fields = [];
  const base =
    Object.hasOwn(object.schema.properties, 'id') &&
    object.schema.properties.id.type === 'string';
  for (const [property, schema] of Object.entries(object.schema.properties)) {
    if (base && property === 'id') continue;
    const key = `${object.key}.properties.${property}`,
      type = typeFor(schema, key, imports),
      child = objectChild(schema, key);
    const decorators = ['@Expose()'];
    if (child) {
      imports.set(child.className, child.file);
      decorators.push(`@Type(() => ${child.className})`);
    }
    const required = (object.schema.required ?? []).includes(property);
    fields.push(
      `  ${decorators.join('\n  ')}\n  ${property}${required ? '!' : '?'}: ${type};`,
    );
  }
  imports.delete(object.className);
  const text = `// Explicit public allowlist for ${object.key}; regenerate only with reviewed contract changes.\nimport { Exclude${fields.length ? ', Expose' : ''}${fields.some((field) => field.includes('@Type')) ? ', Type' : ''} } from 'class-transformer';\n${base ? `import { PublicIdentitySerializer } from '${importPath(object.file, 'src/common/serializers/public-identity.serializer.ts')}';\n` : ''}${[...imports].map(([name, file]) => `import { ${name} } from '${importPath(object.file, file)}';`).join('\n')}${imports.size ? '\n' : ''}${fields.some((field) => field.includes('JsonValue')) ? `import type { JsonValue } from '${importPath(object.file, 'src/database/interfaces/json-value.ts')}';\n` : ''}\n@Exclude()\nexport class ${object.className}${base ? ' extends PublicIdentitySerializer' : ''} {\n${fields.join('\n\n')}\n}\n`;
  outputs.set(object.file, text);
}

for (const module of new Set(
  [...objects.values()].map((object) => object.module),
)) {
  const entries = definitions.filter((object) => object.module === module);
  outputs.set(
    `src/${module}/serializers/index.ts`,
    entries
      .map(
        (object) =>
          `export { ${object.className} } from '${importPath(`src/${module}/serializers/index.ts`, object.file)}';`,
      )
      .join('\n') +
      '\n' +
      (module === 'common'
        ? "export { PublicIdentitySerializer } from './public-identity.serializer.js';\n"
        : module === 'notifications'
          ? "export { LiveEventDataSerializer } from './live-event-data.serializer.js';\n"
          : ''),
  );
}

const featureRegistries = [];

for (const module of new Set(
  definitions.map((definition) => definition.module),
)) {
  const entries = [...objects.entries()].filter(
    ([, definition]) => definition.module === module,
  );
  const imports = definitions.filter(
    (definition) => definition.module === module,
  );
  const file = `src/${module}/serializers/response-schema-registry.ts`;
  const exportName = `${pascal(module)}ResponseSchemas`;
  featureRegistries.push({ file, exportName });
  const source = `import type { PublicResponseConstructor } from '${importPath(file, 'src/common/serializers/interfaces/public-response-constructor.ts')}';\n${imports.map((object) => `import { ${object.className} } from '${importPath(file, object.file)}';`).join('\n')}\n\nexport const ${exportName}: Readonly<Record<string, PublicResponseConstructor>> = {\n${entries.map(([key, object]) => ` '${key}': ${object.className},`).join('\n')}\n};\n`;
  outputs.set(file, source);
}

const registry = `import type { PublicResponseConstructor } from './interfaces/public-response-constructor.js';\n${featureRegistries.map(({ file, exportName }) => `import { ${exportName} } from '${importPath('src/common/serializers/response-schema-registry.ts', file)}';`).join('\n')}\n\n/** Every closed response shape resolves to a feature-owned explicit allowlist. */\nexport const responseSchemaRegistry: Readonly<Record<string, PublicResponseConstructor>> = {\n${featureRegistries.map(({ exportName }) => ` ...${exportName},`).join('\n')}\n};\n`;

// The common feature registry has a distinct name so it does not overwrite this combined registry.
const common = featureRegistries.find(
  (feature) => feature.exportName === 'CommonResponseSchemas',
);

if (common) {
  const text = outputs.get(common.file);
  outputs.delete(common.file);
  common.file = 'src/common/serializers/common-response-schema-registry.ts';
  outputs.set(common.file, text);
}

outputs.set(
  'src/common/serializers/response-schema-registry.ts',
  registry.replace(
    "'./response-schema-registry.js'",
    "'./common-response-schema-registry.js'",
  ),
);

function generatedFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? generatedFiles(join(directory, entry.name))
      : entry.name.endsWith('.ts') &&
          readFileSync(join(directory, entry.name), 'utf8').startsWith(
            '// Explicit public allowlist for ',
          )
        ? [join(directory, entry.name)]
        : [],
  );
}

const stale = generatedFiles(join(root, 'src')).filter(
  (file) => !outputs.has(relative(root, file)),
);

if (check && stale.length)
  throw new Error(
    `Obsolete generated serializer files: ${stale.length}; regenerate and review.`,
  );

if (!check) stale.forEach((file) => unlinkSync(file));

let drift = [];

for (const [file, raw] of outputs) {
  const config = await resolveConfig(join(root, file));
  const text = addCodeSpacing(
    await format(raw, { ...config, parser: 'typescript' }),
  );
  if (check) {
    try {
      if (readFileSync(join(root, file), 'utf8') !== text) drift.push(file);
    } catch {
      drift.push(file);
    }
  } else {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
}

if (drift.length)
  throw new Error(
    `Serializer allowlists drifted (${drift.length} files); run serializers:generate and review.`,
  );

console.log(
  `Verified ${objects.size} closed response shapes using ${definitions.length} explicit serializers across ${new Set([...objects.values()].map((object) => object.module)).size} features.`,
);
