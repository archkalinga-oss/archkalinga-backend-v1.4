/** Keep generated task serializers in the same responsibility groups as handlers. */
export function taskSerializerGroup(className) {
  if (/^(CreateTaskSubmission|TaskForm)/.test(className)) return 'creation';
  if (/Schedule|Gantt|Calendar|Planning/.test(className)) return 'scheduling';
  if (/ChecklistAction|ChecklistResponse/.test(className)) return 'checklists';
  if (/TaskStructure/.test(className)) return 'structure';
  if (/Comment/.test(className)) return 'comments';
  if (/View|SearchTask|DependenciesTask|ActivityTask/.test(className))
    return 'views';
  if (/EditTask|ReporteeTask/.test(className)) return 'updates';
  if (/^PublicTaskUser/.test(className)) return 'shared';
  return 'tasks';
}
