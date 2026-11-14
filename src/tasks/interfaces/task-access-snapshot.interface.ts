import type { JsonValue } from '../../database/interfaces/json-value.js';

export interface ITaskAccessSnapshot {
  id: string;
  projectId: string;
  parentTaskId: string | null;
  reporteeUserId: string;
  createdByUserId: string;
  title: string;
  description: JsonValue;
  rank: number;
  revision: number;
  deletedAt: Date | null;
}
