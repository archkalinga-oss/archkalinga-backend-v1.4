import { isUUID } from "class-validator";
import type { JsonValue } from "../../database/interfaces/json-value.js";

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Only documented recovery facts cross the error boundary; exception objects never do. */
export function publicErrorDetails(
  code: string,
  value: unknown,
): JsonValue | undefined {
  if (!object(value)) return undefined;
  if (code === "VALIDATION_FAILED" && Array.isArray(value.issues)) {
    return {
      issues: value.issues
        .filter(object)
        .filter(
          (issue) =>
            typeof issue.path === "string" && typeof issue.message === "string",
        )
        .map((issue) => ({
          path: String(issue.path),
          message: String(issue.message),
        })),
    };
  }
  if (
    [
      "INVALID_SCHEDULE_REFERENCE",
      "MANUAL_START_CONFLICT",
      "MANUAL_FINISH_CONFLICT",
    ].includes(code) &&
    typeof value.id === "string" &&
    isUUID(value.id)
  )
    return { id: value.id };
  return undefined;
}
