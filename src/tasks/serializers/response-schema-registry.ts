import type { PublicResponseConstructor } from '../../common/serializers/interfaces/public-response-constructor.js';
import { ListTaskResponseSerializer } from './tasks/list-task-response-serializer.js';
import { ListTaskResponseItemsItemSerializer } from './tasks/list-task-response-items-item-serializer.js';
import { TaskResponseSerializer } from './tasks/task-response-serializer.js';
import { TaskResponseChecklistItemSerializer } from './tasks/task-response-checklist-item-serializer.js';
import { TaskResponseChecklistItemProgressSerializer } from './tasks/task-response-checklist-item-progress-serializer.js';
import { TaskResponseChecklistItemCapabilitiesItemSerializer } from './tasks/task-response-checklist-item-capabilities-item-serializer.js';
import { TaskResponseChildrenItemSerializer } from './tasks/task-response-children-item-serializer.js';
import { TaskResponseCapabilitiesSerializer } from './tasks/task-response-capabilities-serializer.js';
import { TaskResponseDescriptionSerializer } from './tasks/task-response-description-serializer.js';
import { EditTaskResponseSerializer } from './updates/edit-task-response-serializer.js';
import { EditTaskResponseReceiptVariant1Serializer } from './updates/edit-task-response-receipt-variant1-serializer.js';
import { EditTaskResponseReceiptVariant2Serializer } from './updates/edit-task-response-receipt-variant2-serializer.js';
import { ReporteeTaskResponseSerializer } from './updates/reportee-task-response-serializer.js';
import { CreateTaskSubmissionResponseSerializer } from './creation/create-task-submission-response-serializer.js';
import { CreateTaskSubmissionResponseReceiptSerializer } from './creation/create-task-submission-response-receipt-serializer.js';
import { MoveTaskStructureResponseSerializer } from './structure/move-task-structure-response-serializer.js';
import { ReopenTaskStructureResponseSerializer } from './structure/reopen-task-structure-response-serializer.js';
import { HistoryChecklistResponseItemSerializer } from './checklists/history-checklist-response-item-serializer.js';
import { HistoryChecklistResponseItemEvidenceItemSerializer } from './checklists/history-checklist-response-item-evidence-item-serializer.js';
import { HistoryChecklistResponseItemNotesItemSerializer } from './checklists/history-checklist-response-item-notes-item-serializer.js';
import { HistoryChecklistResponseItemEvidencePageSerializer } from './checklists/history-checklist-response-item-evidence-page-serializer.js';
import { NoteChecklistResponseVariant2Serializer } from './checklists/note-checklist-response-variant2-serializer.js';
import { EditChecklistResponseSerializer } from './checklists/edit-checklist-response-serializer.js';
import { ChecklistActionResultSerializer } from './checklists/checklist-action-result-serializer.js';
import { ChecklistActionResultReceiptSerializer } from './checklists/checklist-action-result-receipt-serializer.js';
import { ChecklistActionResultCurrentSerializer } from './checklists/checklist-action-result-current-serializer.js';
import { BoardViewResponseSerializer } from './views/board-view-response-serializer.js';
import { BoardViewResponseItemsItemSerializer } from './views/board-view-response-items-item-serializer.js';
import { BoardViewResponseItemsItemTaskSerializer } from './views/board-view-response-items-item-task-serializer.js';
import { TreeViewResponseSerializer } from './views/tree-view-response-serializer.js';
import { TreeViewResponseItemsItemSerializer } from './views/tree-view-response-items-item-serializer.js';
import { TreeViewResponseItemsItemParentSerializer } from './views/tree-view-response-items-item-parent-serializer.js';
import { PublicTaskUserSerializer } from './shared/public-task-user-serializer.js';
import { SearchTaskResponseSerializer } from './views/search-task-response-serializer.js';
import { DependenciesTaskResponseSerializer } from './views/dependencies-task-response-serializer.js';
import { DependenciesTaskResponseTasksItemSerializer } from './views/dependencies-task-response-tasks-item-serializer.js';
import { ActivityTaskResponseItemSerializer } from './views/activity-task-response-item-serializer.js';
import { CommentsTaskResponseItemSerializer } from './comments/comments-task-response-item-serializer.js';
import { CommentTaskResponseSerializer } from './comments/comment-task-response-serializer.js';
import { UncalculatedGanttResponseSerializer } from './scheduling/uncalculated-gantt-response-serializer.js';
import { UncalculatedGanttResponseCalendarSerializer } from './scheduling/uncalculated-gantt-response-calendar-serializer.js';
import { CalculatedGanttResponseSerializer } from './scheduling/calculated-gantt-response-serializer.js';
import { CalculatedGanttResponseItemsItemSerializer } from './scheduling/calculated-gantt-response-items-item-serializer.js';
import { CalculatedGanttResponseDependenciesItemSerializer } from './scheduling/calculated-gantt-response-dependencies-item-serializer.js';
import { RunsScheduleResponseItemSerializer } from './scheduling/runs-schedule-response-item-serializer.js';
import { CalculateProjectPlanningResponseSerializer } from './scheduling/calculate-project-planning-response-serializer.js';
import { CalculateProjectPlanningResponseReceiptSerializer } from './scheduling/calculate-project-planning-response-receipt-serializer.js';
import { CalculateProjectPlanningResponseCurrentSerializer } from './scheduling/calculate-project-planning-response-current-serializer.js';
import { CalculateProjectPlanningResponseCurrentTargetSerializer } from './scheduling/calculate-project-planning-response-current-target-serializer.js';
import { RunScheduleResponseSerializer } from './scheduling/run-schedule-response-serializer.js';
import { ItemScheduleResponseVariant1Serializer } from './scheduling/item-schedule-response-variant1-serializer.js';
import { ItemScheduleResponseVariant2Serializer } from './scheduling/item-schedule-response-variant2-serializer.js';
import { OverridesScheduleResponseItemSerializer } from './scheduling/overrides-schedule-response-item-serializer.js';
import { DependencyScheduleItemResponseSerializer } from './scheduling/dependency-schedule-item-response-serializer.js';
import { DependencyScheduleItemResponseReceiptSerializer } from './scheduling/dependency-schedule-item-response-receipt-serializer.js';
import { PlanningProjectPlanningResponseSerializer } from './scheduling/planning-project-planning-response-serializer.js';
import { PlanningProjectPlanningResponseReceiptSerializer } from './scheduling/planning-project-planning-response-receipt-serializer.js';
import { CurrentCalendarProjectPlanningResponseSerializer } from './scheduling/current-calendar-project-planning-response-serializer.js';
import { CurrentCalendarProjectPlanningResponseExceptionsItemSerializer } from './scheduling/current-calendar-project-planning-response-exceptions-item-serializer.js';
import { TaskFormResponseSerializer } from './creation/task-form-response-serializer.js';
import { TaskFormResponseBranchFromSerializer } from './creation/task-form-response-branch-from-serializer.js';
import { TaskFormResponseTaskSerializer } from './creation/task-form-response-task-serializer.js';
import { TaskFormResponseChecklistsItemSerializer } from './creation/task-form-response-checklists-item-serializer.js';
import { TaskFormResponseChecklistsItemDeliverablesItemSerializer } from './creation/task-form-response-checklists-item-deliverables-item-serializer.js';
import { TaskFormResponseDependenciesItemSerializer } from './creation/task-form-response-dependencies-item-serializer.js';
import { TaskFormResponseTaskDependenciesItemSerializer } from './creation/task-form-response-task-dependencies-item-serializer.js';
import { ListTaskAssignmentConsentResponseSerializer } from './tasks/list-task-assignment-consent-response-serializer.js';
import { ListTaskAssignmentConsentResponseItemsItemSerializer } from './tasks/list-task-assignment-consent-response-items-item-serializer.js';
import { DecideTaskAssignmentConsentResponseSerializer } from './tasks/decide-task-assignment-consent-response-serializer.js';
import { DecideTaskAssignmentConsentResponseReceiptSerializer } from './tasks/decide-task-assignment-consent-response-receipt-serializer.js';
import { OfferTaskAssignmentConsentResponseSerializer } from './tasks/offer-task-assignment-consent-response-serializer.js';

export const TasksResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  WorkController_list: ListTaskResponseSerializer,
  'WorkController_list.properties.items.items':
    ListTaskResponseItemsItemSerializer,
  WorkController_detail: TaskResponseSerializer,
  'WorkController_detail.properties.checklist.items':
    TaskResponseChecklistItemSerializer,
  'WorkController_detail.properties.checklist.items.properties.progress':
    TaskResponseChecklistItemProgressSerializer,
  'WorkController_detail.properties.checklist.items.properties.capabilities.items':
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  'WorkController_detail.properties.children.items':
    TaskResponseChildrenItemSerializer,
  'WorkController_detail.properties.capabilities':
    TaskResponseCapabilitiesSerializer,
  'WorkController_detail.properties.description.anyOf.1':
    TaskResponseDescriptionSerializer,
  WorkController_edit: EditTaskResponseSerializer,
  'WorkController_edit.properties.current': TaskResponseSerializer,
  'WorkController_edit.properties.current.properties.checklist.items':
    TaskResponseChecklistItemSerializer,
  'WorkController_edit.properties.current.properties.checklist.items.properties.progress':
    TaskResponseChecklistItemProgressSerializer,
  'WorkController_edit.properties.current.properties.checklist.items.properties.capabilities.items':
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  'WorkController_edit.properties.current.properties.children.items':
    TaskResponseChildrenItemSerializer,
  'WorkController_edit.properties.current.properties.capabilities':
    TaskResponseCapabilitiesSerializer,
  'WorkController_edit.properties.current.properties.description.anyOf.1':
    TaskResponseDescriptionSerializer,
  'WorkController_edit.properties.receipt.anyOf.0':
    EditTaskResponseReceiptVariant1Serializer,
  'WorkController_edit.properties.receipt.anyOf.1':
    EditTaskResponseReceiptVariant2Serializer,
  WorkController_assign: EditTaskResponseSerializer,
  'WorkController_assign.properties.current': TaskResponseSerializer,
  'WorkController_assign.properties.current.properties.checklist.items':
    TaskResponseChecklistItemSerializer,
  'WorkController_assign.properties.current.properties.checklist.items.properties.progress':
    TaskResponseChecklistItemProgressSerializer,
  'WorkController_assign.properties.current.properties.checklist.items.properties.capabilities.items':
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  'WorkController_assign.properties.current.properties.children.items':
    TaskResponseChildrenItemSerializer,
  'WorkController_assign.properties.current.properties.capabilities':
    TaskResponseCapabilitiesSerializer,
  'WorkController_assign.properties.current.properties.description.anyOf.1':
    TaskResponseDescriptionSerializer,
  'WorkController_assign.properties.receipt.anyOf.0':
    EditTaskResponseReceiptVariant1Serializer,
  'WorkController_assign.properties.receipt.anyOf.1':
    EditTaskResponseReceiptVariant2Serializer,
  WorkController_reportee: ReporteeTaskResponseSerializer,
  'WorkController_reportee.properties.receipt.anyOf.0':
    EditTaskResponseReceiptVariant1Serializer,
  'WorkController_reportee.properties.receipt.anyOf.1':
    EditTaskResponseReceiptVariant2Serializer,
  WorkController_checklist: EditTaskResponseSerializer,
  'WorkController_checklist.properties.current': TaskResponseSerializer,
  'WorkController_checklist.properties.current.properties.checklist.items':
    TaskResponseChecklistItemSerializer,
  'WorkController_checklist.properties.current.properties.checklist.items.properties.progress':
    TaskResponseChecklistItemProgressSerializer,
  'WorkController_checklist.properties.current.properties.checklist.items.properties.capabilities.items':
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  'WorkController_checklist.properties.current.properties.children.items':
    TaskResponseChildrenItemSerializer,
  'WorkController_checklist.properties.current.properties.capabilities':
    TaskResponseCapabilitiesSerializer,
  'WorkController_checklist.properties.current.properties.description.anyOf.1':
    TaskResponseDescriptionSerializer,
  'WorkController_checklist.properties.receipt.anyOf.0':
    EditTaskResponseReceiptVariant1Serializer,
  'WorkController_checklist.properties.receipt.anyOf.1':
    EditTaskResponseReceiptVariant2Serializer,
  TaskCreationController_createTask: CreateTaskSubmissionResponseSerializer,
  'TaskCreationController_createTask.properties.receipt':
    CreateTaskSubmissionResponseReceiptSerializer,
  'TaskCreationController_createTask.properties.current.anyOf.1':
    TaskResponseSerializer,
  'TaskCreationController_createTask.properties.current.anyOf.1.properties.checklist.items':
    TaskResponseChecklistItemSerializer,
  'TaskCreationController_createTask.properties.current.anyOf.1.properties.checklist.items.properties.progress':
    TaskResponseChecklistItemProgressSerializer,
  'TaskCreationController_createTask.properties.current.anyOf.1.properties.checklist.items.properties.capabilities.items':
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  'TaskCreationController_createTask.properties.current.anyOf.1.properties.children.items':
    TaskResponseChildrenItemSerializer,
  'TaskCreationController_createTask.properties.current.anyOf.1.properties.capabilities':
    TaskResponseCapabilitiesSerializer,
  'TaskCreationController_createTask.properties.current.anyOf.1.properties.description.anyOf.1':
    TaskResponseDescriptionSerializer,
  StructureController_move: MoveTaskStructureResponseSerializer,
  StructureController_delete: MoveTaskStructureResponseSerializer,
  StructureController_removeReportee: MoveTaskStructureResponseSerializer,
  StructureController_classify: MoveTaskStructureResponseSerializer,
  StructureController_reopen: ReopenTaskStructureResponseSerializer,
  'ChecklistController_history.items': HistoryChecklistResponseItemSerializer,
  'ChecklistController_history.items.properties.evidence.items':
    HistoryChecklistResponseItemEvidenceItemSerializer,
  'ChecklistController_history.items.properties.notes.items':
    HistoryChecklistResponseItemNotesItemSerializer,
  'ChecklistController_history.items.properties.evidencePage':
    HistoryChecklistResponseItemEvidencePageSerializer,
  'ChecklistController_history.items.properties.notesPage':
    HistoryChecklistResponseItemEvidencePageSerializer,
  'ChecklistController_note.anyOf.0':
    HistoryChecklistResponseItemNotesItemSerializer,
  'ChecklistController_note.anyOf.1': NoteChecklistResponseVariant2Serializer,
  ChecklistController_edit: EditChecklistResponseSerializer,
  'ChecklistController_historyPage.anyOf.0.items':
    HistoryChecklistResponseItemEvidenceItemSerializer,
  'ChecklistController_historyPage.anyOf.1.items':
    HistoryChecklistResponseItemNotesItemSerializer,
  'WorkController_workflow.anyOf.0': ChecklistActionResultSerializer,
  'WorkController_workflow.anyOf.0.properties.receipt':
    ChecklistActionResultReceiptSerializer,
  'WorkController_workflow.anyOf.0.properties.current':
    ChecklistActionResultCurrentSerializer,
  'WorkController_workflow.anyOf.0.properties.taskProgress':
    TaskResponseChecklistItemProgressSerializer,
  'WorkController_workflow.anyOf.1': ChecklistActionResultSerializer,
  'WorkController_workflow.anyOf.1.properties.receipt':
    ChecklistActionResultReceiptSerializer,
  'WorkController_workflow.anyOf.1.properties.current':
    ChecklistActionResultCurrentSerializer,
  'WorkController_workflow.anyOf.1.properties.taskProgress':
    TaskResponseChecklistItemProgressSerializer,
  'CollaborationController_view.anyOf.0': BoardViewResponseSerializer,
  'CollaborationController_view.anyOf.0.properties.items.items':
    BoardViewResponseItemsItemSerializer,
  'CollaborationController_view.anyOf.0.properties.items.items.properties.task':
    BoardViewResponseItemsItemTaskSerializer,
  'CollaborationController_view.anyOf.0.properties.items.items.properties.capabilities.items':
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  'CollaborationController_view.anyOf.1': TreeViewResponseSerializer,
  'CollaborationController_view.anyOf.1.properties.items.items':
    TreeViewResponseItemsItemSerializer,
  'CollaborationController_view.anyOf.1.properties.items.items.properties.description.anyOf.1':
    TaskResponseDescriptionSerializer,
  'CollaborationController_view.anyOf.1.properties.items.items.properties.parent.anyOf.1':
    TreeViewResponseItemsItemParentSerializer,
  'CollaborationController_view.anyOf.1.properties.items.items.properties.assignees.items':
    PublicTaskUserSerializer,
  'CollaborationController_view.anyOf.1.properties.items.items.properties.reportee':
    PublicTaskUserSerializer,
  CollaborationController_search: SearchTaskResponseSerializer,
  'CollaborationController_search.properties.items.items':
    TreeViewResponseItemsItemParentSerializer,
  CollaborationController_dependencies: DependenciesTaskResponseSerializer,
  'CollaborationController_dependencies.properties.tasks.items':
    DependenciesTaskResponseTasksItemSerializer,
  'CollaborationController_dependencies.properties.checklist.items':
    DependenciesTaskResponseTasksItemSerializer,
  'CollaborationController_activity.items': ActivityTaskResponseItemSerializer,
  'CollaborationController_comments.items': CommentsTaskResponseItemSerializer,
  CollaborationController_comment: CommentTaskResponseSerializer,
  'CollaborationController_comment.properties.receipt':
    MoveTaskStructureResponseSerializer,
  'CollaborationController_comment.properties.current.anyOf.1':
    CommentsTaskResponseItemSerializer,
  CollaborationController_edit: CommentsTaskResponseItemSerializer,
  'SchedulingController_gantt.anyOf.0': UncalculatedGanttResponseSerializer,
  'SchedulingController_gantt.anyOf.0.properties.calendar.anyOf.1':
    UncalculatedGanttResponseCalendarSerializer,
  'SchedulingController_gantt.anyOf.1': CalculatedGanttResponseSerializer,
  'SchedulingController_gantt.anyOf.1.properties.items.items':
    CalculatedGanttResponseItemsItemSerializer,
  'SchedulingController_gantt.anyOf.1.properties.dependencies.items':
    CalculatedGanttResponseDependenciesItemSerializer,
  'SchedulingController_gantt.anyOf.1.properties.calendar.anyOf.1':
    UncalculatedGanttResponseCalendarSerializer,
  'SchedulingController_runs.items': RunsScheduleResponseItemSerializer,
  SchedulePlanningController_calculate:
    CalculateProjectPlanningResponseSerializer,
  'SchedulePlanningController_calculate.properties.receipt':
    CalculateProjectPlanningResponseReceiptSerializer,
  'SchedulePlanningController_calculate.properties.current':
    CalculateProjectPlanningResponseCurrentSerializer,
  'SchedulePlanningController_calculate.properties.current.properties.target.anyOf.1':
    CalculateProjectPlanningResponseCurrentTargetSerializer,
  SchedulingController_run: RunScheduleResponseSerializer,
  'SchedulingController_item.anyOf.0': ItemScheduleResponseVariant1Serializer,
  'SchedulingController_item.anyOf.0.properties.calendar.anyOf.1':
    UncalculatedGanttResponseCalendarSerializer,
  'SchedulingController_item.anyOf.1': ItemScheduleResponseVariant2Serializer,
  'SchedulingController_item.anyOf.1.properties.calendar.anyOf.1':
    UncalculatedGanttResponseCalendarSerializer,
  ScheduleItemsController_override: CalculateProjectPlanningResponseSerializer,
  'ScheduleItemsController_override.properties.receipt':
    CalculateProjectPlanningResponseReceiptSerializer,
  'ScheduleItemsController_override.properties.current':
    CalculateProjectPlanningResponseCurrentSerializer,
  'ScheduleItemsController_override.properties.current.properties.target.anyOf.1':
    CalculateProjectPlanningResponseCurrentTargetSerializer,
  'SchedulingController_overrides.items':
    OverridesScheduleResponseItemSerializer,
  ScheduleItemsController_dependency: DependencyScheduleItemResponseSerializer,
  'ScheduleItemsController_dependency.properties.receipt':
    DependencyScheduleItemResponseReceiptSerializer,
  'ScheduleItemsController_dependency.properties.current':
    CalculateProjectPlanningResponseCurrentSerializer,
  'ScheduleItemsController_dependency.properties.current.properties.target.anyOf.1':
    CalculateProjectPlanningResponseCurrentTargetSerializer,
  ScheduleItemsController_removeDependency:
    CalculateProjectPlanningResponseSerializer,
  'ScheduleItemsController_removeDependency.properties.receipt':
    CalculateProjectPlanningResponseReceiptSerializer,
  'ScheduleItemsController_removeDependency.properties.current':
    CalculateProjectPlanningResponseCurrentSerializer,
  'ScheduleItemsController_removeDependency.properties.current.properties.target.anyOf.1':
    CalculateProjectPlanningResponseCurrentTargetSerializer,
  ScheduleItemsController_restore: CalculateProjectPlanningResponseSerializer,
  'ScheduleItemsController_restore.properties.receipt':
    CalculateProjectPlanningResponseReceiptSerializer,
  'ScheduleItemsController_restore.properties.current':
    CalculateProjectPlanningResponseCurrentSerializer,
  'ScheduleItemsController_restore.properties.current.properties.target.anyOf.1':
    CalculateProjectPlanningResponseCurrentTargetSerializer,
  SchedulePlanningController_planning:
    PlanningProjectPlanningResponseSerializer,
  'SchedulePlanningController_planning.properties.receipt':
    PlanningProjectPlanningResponseReceiptSerializer,
  'SchedulePlanningController_planning.properties.current':
    CalculateProjectPlanningResponseCurrentSerializer,
  'SchedulePlanningController_planning.properties.current.properties.target.anyOf.1':
    CalculateProjectPlanningResponseCurrentTargetSerializer,
  SchedulePlanningController_currentCalendar:
    CurrentCalendarProjectPlanningResponseSerializer,
  'SchedulePlanningController_currentCalendar.properties.exceptions.items':
    CurrentCalendarProjectPlanningResponseExceptionsItemSerializer,
  SchedulePlanningController_calendar:
    CalculateProjectPlanningResponseSerializer,
  'SchedulePlanningController_calendar.properties.receipt':
    CalculateProjectPlanningResponseReceiptSerializer,
  'SchedulePlanningController_calendar.properties.current':
    CalculateProjectPlanningResponseCurrentSerializer,
  'SchedulePlanningController_calendar.properties.current.properties.target.anyOf.1':
    CalculateProjectPlanningResponseCurrentTargetSerializer,
  TaskEditWizardController_getTaskForm: TaskFormResponseSerializer,
  'TaskEditWizardController_getTaskForm.properties.branchFrom':
    TaskFormResponseBranchFromSerializer,
  'TaskEditWizardController_getTaskForm.properties.task':
    TaskFormResponseTaskSerializer,
  'TaskEditWizardController_getTaskForm.properties.task.properties.description.anyOf.1':
    TaskResponseDescriptionSerializer,
  'TaskEditWizardController_getTaskForm.properties.checklists.items':
    TaskFormResponseChecklistsItemSerializer,
  'TaskEditWizardController_getTaskForm.properties.checklists.items.properties.deliverables.items':
    TaskFormResponseChecklistsItemDeliverablesItemSerializer,
  'TaskEditWizardController_getTaskForm.properties.starterDocuments.items':
    TaskFormResponseChecklistsItemDeliverablesItemSerializer,
  'TaskEditWizardController_getTaskForm.properties.dependencies.items':
    TaskFormResponseDependenciesItemSerializer,
  'TaskEditWizardController_getTaskForm.properties.taskDependencies.items':
    TaskFormResponseTaskDependenciesItemSerializer,
  TaskAssignmentConsentController_list:
    ListTaskAssignmentConsentResponseSerializer,
  'TaskAssignmentConsentController_list.properties.items.items':
    ListTaskAssignmentConsentResponseItemsItemSerializer,
  TaskAssignmentConsentController_decide:
    DecideTaskAssignmentConsentResponseSerializer,
  'TaskAssignmentConsentController_decide.properties.receipt':
    DecideTaskAssignmentConsentResponseReceiptSerializer,
  TaskAssignmentConsentController_offer:
    OfferTaskAssignmentConsentResponseSerializer,
};
