import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import ts from 'typescript';
import { updateControllerOperation } from './openapi-controller-contracts.mjs';

test('document upload exports the required multipart binary file body', () => {
  const source = ts.createSourceFile(
    'controller.ts',
    `
    class DocumentFilesController {
      upload(@UploadedFile() file: unknown) {}
    }
  `,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const node = source.statements[0];
  const member = node.members[0];
  const call = (target, name) =>
    (ts.canHaveDecorators(target) ? (ts.getDecorators(target) ?? []) : [])
      .map((decorator) => decorator.expression)
      .find(
        (expression) =>
          ts.isCallExpression(expression) &&
          expression.expression.getText(source) === name,
      );
  const operation = {
    operationId: 'DocumentsController_upload',
    responses: {},
  };
  updateControllerOperation({
    operation,
    node,
    member,
    entry: {
      file: '/fixture/src/documents/controllers/document-files.controller.ts',
    },
    root: '/fixture',
    call,
    literal: () => undefined,
    requestSchemas: {},
    document: { components: { schemas: {} } },
  });
  assert.deepEqual(operation.requestBody, {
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
  });
});
