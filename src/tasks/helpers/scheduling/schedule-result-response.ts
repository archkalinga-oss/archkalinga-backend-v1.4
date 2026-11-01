export function scheduleResultResponse(
  row: Record<string, unknown>,
  canReadAll: boolean,
) {
  const { checklist_entry_id, explanation, ...details } = row;
  return {
    ...Object.fromEntries(
      Object.entries(details).map(([key, value]) => [
        key.replace(/_([a-z])/g, (_match: string, letter: string) =>
          letter.toUpperCase(),
        ),
        value,
      ]),
    ),
    checklistItemId: checklist_entry_id,
    explanation: canReadAll
      ? explanation
      : { drivingDependenciesRestricted: true },
  };
}
