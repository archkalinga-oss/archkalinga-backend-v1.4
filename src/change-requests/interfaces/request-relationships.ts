export interface RequestRelationships {
  reportee: boolean;
  assignee: boolean;
  current?: boolean;
  atRequester?: boolean;
  requester?: boolean;
  canEscalate?: boolean;
  canReturn?: boolean;
  canTransfer?: boolean;
  workComplete?: boolean;
}
