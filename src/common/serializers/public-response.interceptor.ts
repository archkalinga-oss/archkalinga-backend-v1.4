import { publicResponseSchema } from './public-response-contract.js';
import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import { map } from 'rxjs';
import type { Response } from 'express';
import { DomainError } from '../errors/domain-error.js';
import { serializeOperationResponse } from './serialize-response.js';

@Injectable()
export class PublicResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const operation: unknown = Reflect.getMetadata(
      'swagger/apiOperation',
      context.getHandler(),
    );
    if (
      !operation ||
      typeof operation !== 'object' ||
      !('operationId' in operation) ||
      typeof operation.operationId !== 'string' ||
      publicResponseSchema(operation.operationId) === undefined
    )
      throw new DomainError('RESPONSE_SERIALIZER_REQUIRED', 500);
    const operationId = operation.operationId;
    const schema = publicResponseSchema(operationId);
    return next.handle().pipe(
      map((value: unknown) => {
        // The three deliberate binary/SSE handlers own their bytes and have no JSON success schema.
        if (
          schema === null &&
          context.switchToHttp().getResponse<Response>().headersSent
        )
          return value;
        return serializeOperationResponse(operationId, value);
      }),
    );
  }
}
