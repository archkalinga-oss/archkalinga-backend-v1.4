import { instanceToPlain, plainToInstance } from "class-transformer";
import { DomainError } from "../../common/errors/domain-error.js";
import { LiveEventDataSerializer } from "./live-event-data.serializer.js";

export function serializeLiveEventData(value: unknown): object {
  if (
    !value ||
    typeof value !== "object" ||
    !("eventId" in value) ||
    typeof value.eventId !== "string" ||
    !("kind" in value) ||
    !["RECONCILE", "SESSION_ENDED", "RECONNECT_REQUIRED"].includes(
      String(value.kind),
    )
  )
    throw new DomainError("INVALID_PUBLIC_RESPONSE", 500);
  const plain: unknown = instanceToPlain(
    plainToInstance(LiveEventDataSerializer, value, {
      excludeExtraneousValues: true,
      exposeUnsetFields: false,
    }),
    { excludeExtraneousValues: true, exposeUnsetFields: false },
  );
  if (!plain || typeof plain !== "object")
    throw new DomainError("INVALID_PUBLIC_RESPONSE", 500);
  return plain;
}
