export type TaskDocumentTarget =
  { kind: 'STARTER' } | { kind: 'DELIVERABLE'; checklistItemId: string };
