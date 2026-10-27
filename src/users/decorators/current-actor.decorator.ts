import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { ActorContext } from "../interfaces/actor-context.ts";
import { AuthenticatedRequest } from "../interfaces/authenticated-request.ts";

export const CurrentActor = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActorContext => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.actor;
  },
);
