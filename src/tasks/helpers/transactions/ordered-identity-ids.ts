export function orderedIdentityIds(
  actorUserId: string,
  ...groups: readonly string[][]
): string[] {
  return [...new Set([actorUserId, ...groups.flat()])].sort();
}
