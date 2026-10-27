import type { PublicResponseConstructor } from "../../../common/serializers/interfaces/public-response-constructor.js";
import { CreateTaskPackageResponseSerializer } from "./create-task-package-response-serializer.js";
import { CreateTaskPackageResponseReceiptSerializer } from "./create-task-package-response-receipt-serializer.js";
import { CreateTaskPackageResponseCurrentSerializer } from "./create-task-package-response-current-serializer.js";
import { CreateTaskPackageResponseCurrentChecklistItemSerializer } from "./create-task-package-response-current-checklist-item-serializer.js";
import { CreateTaskPackageResponseCurrentChecklistItemProgressSerializer } from "./create-task-package-response-current-checklist-item-progress-serializer.js";
import { CreateTaskPackageResponseCurrentChecklistItemCapabilitiesItemSerializer } from "./create-task-package-response-current-checklist-item-capabilities-item-serializer.js";
import { CreateTaskPackageResponseCurrentChildrenItemSerializer } from "./create-task-package-response-current-children-item-serializer.js";
import { CreateTaskPackageResponseCurrentCapabilitiesSerializer } from "./create-task-package-response-current-capabilities-serializer.js";
import { CreateTaskPackageResponseCurrentDescriptionSerializer } from "./create-task-package-response-current-description-serializer.js";

export const TasksPackagesResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  PackageController_create: CreateTaskPackageResponseSerializer,
  "PackageController_create.properties.receipt":
    CreateTaskPackageResponseReceiptSerializer,
  "PackageController_create.properties.current":
    CreateTaskPackageResponseCurrentSerializer,
  "PackageController_create.properties.current.properties.checklist.items":
    CreateTaskPackageResponseCurrentChecklistItemSerializer,
  "PackageController_create.properties.current.properties.checklist.items.properties.progress":
    CreateTaskPackageResponseCurrentChecklistItemProgressSerializer,
  "PackageController_create.properties.current.properties.checklist.items.properties.capabilities.items":
    CreateTaskPackageResponseCurrentChecklistItemCapabilitiesItemSerializer,
  "PackageController_create.properties.current.properties.children.items":
    CreateTaskPackageResponseCurrentChildrenItemSerializer,
  "PackageController_create.properties.current.properties.capabilities":
    CreateTaskPackageResponseCurrentCapabilitiesSerializer,
  "PackageController_create.properties.current.properties.description.anyOf.1":
    CreateTaskPackageResponseCurrentDescriptionSerializer,
};
