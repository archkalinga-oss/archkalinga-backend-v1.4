export function readSavedRequestId(
  value: unknown,
  field: string,
  failure: string,
): string {
  if (typeof value !== 'object' || value === null || !(field in value))
    throw new Error(failure);
  const result: unknown = Reflect.get(value, field);
  if (typeof result !== 'string') throw new Error(failure);
  return result;
}
