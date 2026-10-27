import type { Request } from "express";
import type { ActorContext } from "./actor-context.js";

export interface AuthenticatedRequest extends Request {
  userId: string;
  actor: ActorContext;
}
