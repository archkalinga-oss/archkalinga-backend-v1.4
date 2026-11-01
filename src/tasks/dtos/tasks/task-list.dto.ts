import { ProjectViewDto } from '../views/task-view.dto.js';

/** Task lists share task filters with tree and board views: offset 0, limit 30, maximum 100. */
export class TaskListDto extends ProjectViewDto {}
