import type { PublicResponseConstructor } from "../../../common/serializers/interfaces/public-response-constructor.js";
import { BoardViewResponseSerializer } from "./board-view-response-serializer.js";
import { BoardViewResponseItemsItemSerializer } from "./board-view-response-items-item-serializer.js";
import { BoardViewResponseItemsItemTaskSerializer } from "./board-view-response-items-item-task-serializer.js";
import { BoardViewResponseItemsItemCapabilitiesItemSerializer } from "./board-view-response-items-item-capabilities-item-serializer.js";
import { TreeViewResponseSerializer } from "./tree-view-response-serializer.js";
import { TreeViewResponseItemsItemSerializer } from "./tree-view-response-items-item-serializer.js";
import { TreeViewResponseItemsItemDescriptionSerializer } from "./tree-view-response-items-item-description-serializer.js";
import { TreeViewResponseItemsItemParentSerializer } from "./tree-view-response-items-item-parent-serializer.js";
import { PublicTaskUserSerializer } from "./public-task-user-serializer.js";
import { SearchTaskCollaborationResponseSerializer } from "./search-task-collaboration-response-serializer.js";
import { DependenciesTaskCollaborationResponseSerializer } from "./dependencies-task-collaboration-response-serializer.js";
import { DependenciesTaskCollaborationResponseTasksItemSerializer } from "./dependencies-task-collaboration-response-tasks-item-serializer.js";
import { ActivityTaskCollaborationResponseItemSerializer } from "./activity-task-collaboration-response-item-serializer.js";
import { CommentsTaskCollaborationResponseItemSerializer } from "./comments-task-collaboration-response-item-serializer.js";
import { CommentTaskCollaborationResponseSerializer } from "./comment-task-collaboration-response-serializer.js";
import { CommentTaskCollaborationResponseReceiptSerializer } from "./comment-task-collaboration-response-receipt-serializer.js";

export const TasksCollaborationResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  "CollaborationController_view.anyOf.0": BoardViewResponseSerializer,
  "CollaborationController_view.anyOf.0.properties.items.items":
    BoardViewResponseItemsItemSerializer,
  "CollaborationController_view.anyOf.0.properties.items.items.properties.task":
    BoardViewResponseItemsItemTaskSerializer,
  "CollaborationController_view.anyOf.0.properties.items.items.properties.capabilities.items":
    BoardViewResponseItemsItemCapabilitiesItemSerializer,
  "CollaborationController_view.anyOf.1": TreeViewResponseSerializer,
  "CollaborationController_view.anyOf.1.properties.items.items":
    TreeViewResponseItemsItemSerializer,
  "CollaborationController_view.anyOf.1.properties.items.items.properties.description.anyOf.1":
    TreeViewResponseItemsItemDescriptionSerializer,
  "CollaborationController_view.anyOf.1.properties.items.items.properties.parent.anyOf.1":
    TreeViewResponseItemsItemParentSerializer,
  "CollaborationController_view.anyOf.1.properties.items.items.properties.assignees.items":
    PublicTaskUserSerializer,
  "CollaborationController_view.anyOf.1.properties.items.items.properties.reportee":
    PublicTaskUserSerializer,
  CollaborationController_search: SearchTaskCollaborationResponseSerializer,
  "CollaborationController_search.properties.items.items":
    TreeViewResponseItemsItemParentSerializer,
  CollaborationController_dependencies:
    DependenciesTaskCollaborationResponseSerializer,
  "CollaborationController_dependencies.properties.tasks.items":
    DependenciesTaskCollaborationResponseTasksItemSerializer,
  "CollaborationController_dependencies.properties.checklist.items":
    DependenciesTaskCollaborationResponseTasksItemSerializer,
  "CollaborationController_activity.items":
    ActivityTaskCollaborationResponseItemSerializer,
  "CollaborationController_comments.items":
    CommentsTaskCollaborationResponseItemSerializer,
  CollaborationController_comment: CommentTaskCollaborationResponseSerializer,
  "CollaborationController_comment.properties.receipt":
    CommentTaskCollaborationResponseReceiptSerializer,
  "CollaborationController_comment.properties.current.anyOf.1":
    CommentsTaskCollaborationResponseItemSerializer,
  CollaborationController_edit: CommentsTaskCollaborationResponseItemSerializer,
};
