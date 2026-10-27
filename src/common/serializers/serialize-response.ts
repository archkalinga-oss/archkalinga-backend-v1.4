import { serializeAuditActor } from "../../activity/serializers/serialize-audit-actor.js";
import { instanceToPlain, plainToInstance } from "class-transformer";
import { DomainError } from "../errors/domain-error.js";
import type { JsonValue } from "../../database/interfaces/json-value.js";
import {
  publicAuditMetadata,
  publicAuditSnapshot,
} from "../../activity/public-audit-snapshot.js";
import { responseSchemaRegistry } from "./response-schema-registry.js";
import {
  responseSchemas,
  publicResponseSchema,
} from "./public-response-contract.js";
import { copyPublicJson } from "./public-json.js";
import type { ResponseSchema } from "./interfaces/response-schema.js";

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function invalid(): never {
  throw new DomainError("INVALID_PUBLIC_RESPONSE", 500);
}

function compatibility(
  schema: ResponseSchema,
  value: unknown,
): number | undefined {
  if (schema.$ref) {
    const name = schema.$ref.replace("#/components/schemas/", "");
    return ["JsonValue", "__schema0", "__schema1"].includes(name)
      ? 1
      : compatibility(responseSchemas[name] ?? {}, value);
  }
  if (schema.anyOf) {
    const scores = schema.anyOf
      .map((branch) => compatibility(branch, value))
      .filter((score): score is number => score !== undefined);
    return scores.length ? Math.max(...scores) : undefined;
  }
  if (
    schema.enum &&
    !schema.enum.some((expected) => Object.is(expected, value))
  )
    return undefined;
  if (schema.type === "null") return value === null ? 1 : undefined;
  if (schema.type === "array") {
    if (!Array.isArray(value) || !schema.items) return undefined;
    let score = 1;
    for (const item of value) {
      const child = compatibility(schema.items, item);
      if (child === undefined) return undefined;
      score += child;
    }
    return score;
  }
  if (schema.type === "object") {
    if (
      !record(value) ||
      value instanceof Date ||
      (schema.required ?? []).some((key) => value[key] === undefined)
    )
      return undefined;
    let score = 1;
    for (const [key, child] of Object.entries(schema.properties ?? {})) {
      if (value[key] === undefined) continue;
      const childScore = compatibility(child, value[key]);
      if (childScore === undefined) return undefined;
      score += 1 + childScore;
    }
    return score;
  }
  if (schema.type === "string")
    return typeof value === "string" || value instanceof Date ? 1 : undefined;
  if (schema.type === "number" || schema.type === "integer")
    return typeof value === "number" && Number.isFinite(value) ? 1 : undefined;
  if (schema.type === "boolean")
    return typeof value === "boolean" ? 1 : undefined;
  return 1;
}

/** Map from an endpoint's reviewed response schema, not from the properties that happen to exist on an entity. */
export function serializeSchemaResponse(
  schema: ResponseSchema,
  key: string,
  value: unknown,
): JsonValue {
  if (schema.$ref) {
    const name = schema.$ref.replace("#/components/schemas/", "");
    const referenced = responseSchemas[name];
    if (!referenced) invalid();
    if (["JsonValue", "__schema0", "__schema1"].includes(name))
      return copyPublicJson(value);
    return serializeSchemaResponse(referenced, name, value);
  }
  if (schema.anyOf) {
    const candidates = schema.anyOf
      .map((branch, index) => ({
        branch,
        index,
        score: compatibility(branch, value),
      }))
      .filter(
        (
          candidate,
        ): candidate is {
          branch: ResponseSchema;
          index: number;
          score: number;
        } => candidate.score !== undefined,
      )
      .sort((left, right) => right.score - left.score);
    const selected = candidates[0];
    if (!selected) invalid();
    return serializeSchemaResponse(
      selected.branch,
      `${key}.anyOf.${selected.index}`,
      value,
    );
  }
  if (compatibility(schema, value) === undefined) invalid();
  if (schema.type === "null") return null;
  if (schema.type === "array") {
    if (!Array.isArray(value) || !schema.items) invalid();
    return value.map((item) =>
      serializeSchemaResponse(schema.items!, `${key}.items`, item),
    );
  }
  if (schema.type === "object") return serializeObject(schema, key, value);
  if (value instanceof Date) return value.toISOString();
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    typeof value === "number"
  )
    return value;
  return invalid();
}

function serializeObject(
  schema: ResponseSchema,
  key: string,
  value: unknown,
): JsonValue {
  if (!record(value)) invalid();
  if (!schema.properties || !Object.keys(schema.properties).length)
    return copyPublicJson(value);
  const serializer = responseSchemaRegistry[key];
  if (!serializer) invalid();
  const output: Record<string, JsonValue> = {};
  const audit =
    typeof value.eventType === "string" &&
    typeof value.resourceType === "string";
  for (const [field, child] of Object.entries(schema.properties)) {
    let item = value[field];
    if (item === undefined) {
      if (schema.required?.includes(field)) invalid();
      continue;
    }
    if (audit && (field === "before" || field === "after"))
      item = publicAuditSnapshot(String(value.resourceType), item);
    if (audit && field === "metadata") item = publicAuditMetadata(item);
    if (audit && field === "actorSnapshot") item = serializeAuditActor(item);
    if (field === "permissions" && child.$ref?.endsWith("/JsonValue")) {
      if (
        !Array.isArray(item) ||
        !item.every((permission) => typeof permission === "string")
      )
        invalid();
    }
    output[field] = serializeSchemaResponse(
      child,
      `${key}.properties.${field}`,
      item,
    );
  }
  const instance = plainToInstance(serializer, output, {
    excludeExtraneousValues: true,
    exposeUnsetFields: false,
  });
  const plain: unknown = instanceToPlain(instance, {
    excludeExtraneousValues: true,
    exposeUnsetFields: false,
  });
  return copyPublicJson(plain);
}

export function serializeOperationResponse(
  operationId: string,
  value: unknown,
): JsonValue | undefined {
  const schema = publicResponseSchema(operationId);
  if (schema === undefined)
    throw new DomainError("RESPONSE_SERIALIZER_REQUIRED", 500);
  if (schema === null) {
    if (value === undefined) return undefined;
    throw new DomainError("INVALID_PUBLIC_RESPONSE", 500);
  }
  return serializeSchemaResponse(schema, operationId, value);
}
