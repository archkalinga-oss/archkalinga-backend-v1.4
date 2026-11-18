import ts from 'typescript';
import { join } from 'node:path';

function groupFor(file, root) {
  const feature = file.slice(join(root, 'src').length + 1).split('/')[0];
  return {
    users: 'Users',
    tasks: 'Tasks',
    projects: 'Projects',
    workspaces: 'Workspaces',
    documents: 'Documents',
    'change-requests': 'Change requests',
    notifications: 'Notifications',
    common: 'Health',
  }[feature];
}

function summaryFor(name) {
  return name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (first) => first.toUpperCase());
}

export function updateControllerOperation({
  operation,
  node,
  member,
  entry,
  root,
  call,
  literal,
  requestSchemas,
  document,
}) {
  const group = groupFor(entry.file, root);
  if (!group) throw new Error(`Missing Swagger group: ${entry.file}`);
  operation.tags = [group];
  operation.summary = summaryFor(member.name.getText());
  const description = call(
    member,
    'ApiOperation',
  )?.arguments[0]?.properties?.find(
    (property) => property.name?.getText() === 'description',
  )?.initializer;
  if (description) operation.description = literal(description);
  const protectedRoute = [node, member].some((target) =>
    call(target, 'UseGuards')?.arguments.some(
      (guard) => guard.getText() === 'SessionGuard',
    ),
  );
  operation.security = protectedRoute ? [{ bearerAuth: [] }] : [];
  if (
    ['SessionController_bootstrap', 'SessionController_refresh'].includes(
      operation.operationId,
    )
  ) {
    operation.security = [{ refreshCookie: [], csrfCookie: [] }];
  }
  const hasBody = member.parameters?.some(
    (parameter) =>
      call(parameter, 'Body') ||
      call(parameter, 'UploadedFile') ||
      call(parameter, 'UploadedFiles'),
  );
  if (!hasBody) delete operation.requestBody;
  const oldParameters = operation.parameters ?? [];
  operation.parameters = oldParameters.filter(
    (item) => !['query', 'path'].includes(item.in),
  );
  for (const parameter of member.parameters ?? []) {
    const param = call(parameter, 'Param');
    if (param && literal(param.arguments[0])) {
      const name = literal(param.arguments[0]);
      const uuid = param.arguments.some(
        (argument) => argument.getText() === 'ParseUUIDPipe',
      );
      operation.parameters.push({
        name,
        in: 'path',
        required: true,
        schema: uuid
          ? { type: 'string', format: 'uuid' }
          : (oldParameters.find(
              (item) => item.in === 'path' && item.name === name,
            )?.schema ?? { type: 'string' }),
      });
    }
    const query = call(parameter, 'Query');
    if (query && query.arguments.length === 0) {
      const fields = requestSchemas.properties(parameter.type.getText());
      operation.parameters.push(
        ...[...fields].map(([name, value]) => ({
          name,
          in: 'query',
          ...value,
        })),
      );
    }
    if (query && query.arguments.length) {
      const name = literal(query.arguments[0]);
      const schema = requestSchemas.typeSchema(parameter.type);
      if (
        query.arguments.some((argument) =>
          argument.getText().includes('ParseUUIDPipe'),
        )
      )
        schema.format = 'uuid';
      operation.parameters.push({
        name,
        in: 'query',
        required: !parameter.questionToken && !parameter.initializer,
        schema,
      });
    }
    if (
      call(parameter, 'Body') &&
      parameter.type?.kind !== ts.SyntaxKind.UnknownKeyword &&
      !member.parameters.some(
        (item) => call(item, 'UploadedFile') || call(item, 'UploadedFiles'),
      )
    ) {
      operation.requestBody = {
        required: true,
        content: {
          'application/json': {
            schema: requestSchemas.typeSchema(parameter.type),
          },
        },
      };
    }
  }
  if (operation.operationId === 'DocumentsController_upload') {
    operation.requestBody = {
      required: true,
      content: {
        'multipart/form-data': {
          schema: {
            type: 'object',
            required: ['file', 'idempotencyKey'],
            additionalProperties: false,
            properties: {
              file: { type: 'string', format: 'binary' },
              idempotencyKey: { type: 'string', minLength: 8, maxLength: 200 },
            },
          },
        },
      },
    };
  }
  if (operation.operationId === 'ChangeRequestFilesController_multipart') {
    operation.requestBody.content[
      'multipart/form-data'
    ].schema.properties.payload.contentSchema = requestSchemas.reference(
      'AddRequestMessageDto',
    );
  }
  if (
    node.name.text === 'TaskCreationController' ||
    (node.name.text === 'TaskEditWizardController' &&
      member.name.getText() === 'editTask')
  ) {
    const schema = requestSchemas.reference(
      node.name.text === 'TaskEditWizardController'
        ? 'EditTaskSubmissionDto'
        : 'TaskSubmissionDto',
    );
    if (node.name.text === 'TaskCreationController')
      document.components.schemas.TaskSubmissionInput = schema;
    operation.requestBody.content['application/json'].schema = schema;
    operation.requestBody.content[
      'multipart/form-data'
    ].schema.properties.payload.contentSchema = schema;
  }
}
