import { DomainError } from '../../../common/errors/domain-error.js';
import type { IExpandedScheduleEdge } from '../../interfaces/expanded-schedule-edge.interface.js';

export function get<T>(map: Map<string, T>, id: string): T {
  const value = map.get(id);
  if (value === undefined)
    throw new DomainError('INVALID_SCHEDULE_REFERENCE', 400, { id });
  return value;
}

export function edgesBy(
  edges: IExpandedScheduleEdge[],
  field: 'predecessorId' | 'successorId',
): Map<string, IExpandedScheduleEdge[]> {
  const result = new Map<string, IExpandedScheduleEdge[]>();
  for (const edge of edges) {
    const current = result.get(edge[field]) ?? [];
    current.push(edge);
    result.set(edge[field], current);
  }
  return result;
}
