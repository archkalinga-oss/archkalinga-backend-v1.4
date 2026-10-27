import type { PublicResponseConstructor } from "../../common/serializers/interfaces/public-response-constructor.js";
import { TaskResponseSerializer } from "./task-response-serializer.js";
import { TaskResponseChecklistItemSerializer } from "./task-response-checklist-item-serializer.js";
import { TaskResponseChecklistItemProgressSerializer } from "./task-response-checklist-item-progress-serializer.js";
import { TaskResponseChecklistItemCapabilitiesItemSerializer } from "./task-response-checklist-item-capabilities-item-serializer.js";
import { TaskResponseChildrenItemSerializer } from "./task-response-children-item-serializer.js";
import { TaskResponseCapabilitiesSerializer } from "./task-response-capabilities-serializer.js";
import { TaskResponseDescriptionSerializer } from "./task-response-description-serializer.js";
import { ListTaskResponseSerializer } from "./list-task-response-serializer.js";
import { ListTaskResponseItemsItemSerializer } from "./list-task-response-items-item-serializer.js";
import { EditTaskResponseSerializer } from "./edit-task-response-serializer.js";
import { EditTaskResponseReceiptVariant1Serializer } from "./edit-task-response-receipt-variant1-serializer.js";
import { EditTaskResponseReceiptVariant2Serializer } from "./edit-task-response-receipt-variant2-serializer.js";
import { ReporteeTaskResponseSerializer } from "./reportee-task-response-serializer.js";
import { BranchTaskStructureResponseSerializer } from "./branch-task-structure-response-serializer.js";
import { MoveTaskStructureResponseSerializer } from "./move-task-structure-response-serializer.js";
import { ReopenTaskStructureResponseSerializer } from "./reopen-task-structure-response-serializer.js";
import { ChecklistActionReplaySerializer } from "./checklist-action-replay-serializer.js";
import { ChecklistActionReplayReceiptSerializer } from "./checklist-action-replay-receipt-serializer.js";
import { ChecklistActionReplayCurrentSerializer } from "./checklist-action-replay-current-serializer.js";
import { ChecklistActionResultSerializer } from "./checklist-action-result-serializer.js";

export const TasksResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  WorkController_create: TaskResponseSerializer,
  "WorkController_create.properties.checklist.items":
    TaskResponseChecklistItemSerializer,
  "WorkController_create.properties.checklist.items.properties.progress":
    TaskResponseChecklistItemProgressSerializer,
  "WorkController_create.properties.checklist.items.properties.capabilities.items":
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  "WorkController_create.properties.children.items":
    TaskResponseChildrenItemSerializer,
  "WorkController_create.properties.capabilities":
    TaskResponseCapabilitiesSerializer,
  "WorkController_create.properties.description.anyOf.1":
    TaskResponseDescriptionSerializer,
  WorkController_list: ListTaskResponseSerializer,
  "WorkController_list.properties.items.items":
    ListTaskResponseItemsItemSerializer,
  WorkController_detail: TaskResponseSerializer,
  "WorkController_detail.properties.checklist.items":
    TaskResponseChecklistItemSerializer,
  "WorkController_detail.properties.checklist.items.properties.progress":
    TaskResponseChecklistItemProgressSerializer,
  "WorkController_detail.properties.checklist.items.properties.capabilities.items":
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  "WorkController_detail.properties.children.items":
    TaskResponseChildrenItemSerializer,
  "WorkController_detail.properties.capabilities":
    TaskResponseCapabilitiesSerializer,
  "WorkController_detail.properties.description.anyOf.1":
    TaskResponseDescriptionSerializer,
  WorkController_edit: EditTaskResponseSerializer,
  "WorkController_edit.properties.current": TaskResponseSerializer,
  "WorkController_edit.properties.current.properties.checklist.items":
    TaskResponseChecklistItemSerializer,
  "WorkController_edit.properties.current.properties.checklist.items.properties.progress":
    TaskResponseChecklistItemProgressSerializer,
  "WorkController_edit.properties.current.properties.checklist.items.properties.capabilities.items":
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  "WorkController_edit.properties.current.properties.children.items":
    TaskResponseChildrenItemSerializer,
  "WorkController_edit.properties.current.properties.capabilities":
    TaskResponseCapabilitiesSerializer,
  "WorkController_edit.properties.current.properties.description.anyOf.1":
    TaskResponseDescriptionSerializer,
  "WorkController_edit.properties.receipt.anyOf.0":
    EditTaskResponseReceiptVariant1Serializer,
  "WorkController_edit.properties.receipt.anyOf.1":
    EditTaskResponseReceiptVariant2Serializer,
  WorkController_assign: EditTaskResponseSerializer,
  "WorkController_assign.properties.current": TaskResponseSerializer,
  "WorkController_assign.properties.current.properties.checklist.items":
    TaskResponseChecklistItemSerializer,
  "WorkController_assign.properties.current.properties.checklist.items.properties.progress":
    TaskResponseChecklistItemProgressSerializer,
  "WorkController_assign.properties.current.properties.checklist.items.properties.capabilities.items":
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  "WorkController_assign.properties.current.properties.children.items":
    TaskResponseChildrenItemSerializer,
  "WorkController_assign.properties.current.properties.capabilities":
    TaskResponseCapabilitiesSerializer,
  "WorkController_assign.properties.current.properties.description.anyOf.1":
    TaskResponseDescriptionSerializer,
  "WorkController_assign.properties.receipt.anyOf.0":
    EditTaskResponseReceiptVariant1Serializer,
  "WorkController_assign.properties.receipt.anyOf.1":
    EditTaskResponseReceiptVariant2Serializer,
  WorkController_reportee: ReporteeTaskResponseSerializer,
  "WorkController_reportee.properties.receipt.anyOf.0":
    EditTaskResponseReceiptVariant1Serializer,
  "WorkController_reportee.properties.receipt.anyOf.1":
    EditTaskResponseReceiptVariant2Serializer,
  WorkController_checklist: EditTaskResponseSerializer,
  "WorkController_checklist.properties.current": TaskResponseSerializer,
  "WorkController_checklist.properties.current.properties.checklist.items":
    TaskResponseChecklistItemSerializer,
  "WorkController_checklist.properties.current.properties.checklist.items.properties.progress":
    TaskResponseChecklistItemProgressSerializer,
  "WorkController_checklist.properties.current.properties.checklist.items.properties.capabilities.items":
    TaskResponseChecklistItemCapabilitiesItemSerializer,
  "WorkController_checklist.properties.current.properties.children.items":
    TaskResponseChildrenItemSerializer,
  "WorkController_checklist.properties.current.properties.capabilities":
    TaskResponseCapabilitiesSerializer,
  "WorkController_checklist.properties.current.properties.description.anyOf.1":
    TaskResponseDescriptionSerializer,
  "WorkController_checklist.properties.receipt.anyOf.0":
    EditTaskResponseReceiptVariant1Serializer,
  "WorkController_checklist.properties.receipt.anyOf.1":
    EditTaskResponseReceiptVariant2Serializer,
  StructureController_branch: BranchTaskStructureResponseSerializer,
  StructureController_move: MoveTaskStructureResponseSerializer,
  StructureController_delete: MoveTaskStructureResponseSerializer,
  StructureController_removeReportee: MoveTaskStructureResponseSerializer,
  StructureController_classify: MoveTaskStructureResponseSerializer,
  StructureController_reopen: ReopenTaskStructureResponseSerializer,
  "WorkController_workflow.anyOf.0": ChecklistActionReplaySerializer,
  "WorkController_workflow.anyOf.0.properties.receipt":
    ChecklistActionReplayReceiptSerializer,
  "WorkController_workflow.anyOf.0.properties.current":
    ChecklistActionReplayCurrentSerializer,
  "WorkController_workflow.anyOf.1": ChecklistActionResultSerializer,
  "WorkController_workflow.anyOf.1.properties.receipt":
    ChecklistActionReplayReceiptSerializer,
  "WorkController_workflow.anyOf.1.properties.current":
    ChecklistActionReplayCurrentSerializer,
  "WorkController_workflow.anyOf.1.properties.taskProgress":
    TaskResponseChecklistItemProgressSerializer,
};
