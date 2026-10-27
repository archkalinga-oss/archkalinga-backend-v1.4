import type { PublicResponseConstructor } from "../../common/serializers/interfaces/public-response-constructor.js";
import { UncalculatedGanttResponseSerializer } from "./uncalculated-gantt-response-serializer.js";
import { CalculatedGanttResponseSerializer } from "./calculated-gantt-response-serializer.js";
import { CalculatedGanttResponseItemsItemSerializer } from "./calculated-gantt-response-items-item-serializer.js";
import { CalculatedGanttResponseDependenciesItemSerializer } from "./calculated-gantt-response-dependencies-item-serializer.js";
import { RunsScheduleResponseItemSerializer } from "./runs-schedule-response-item-serializer.js";
import { CalculateProjectPlanningResponseSerializer } from "./calculate-project-planning-response-serializer.js";
import { RunScheduleResponseSerializer } from "./run-schedule-response-serializer.js";
import { ItemScheduleResponseSerializer } from "./item-schedule-response-serializer.js";
import { OverridesScheduleResponseItemSerializer } from "./overrides-schedule-response-item-serializer.js";
import { DependencyScheduleItemResponseSerializer } from "./dependency-schedule-item-response-serializer.js";
import { PlanningProjectPlanningResponseSerializer } from "./planning-project-planning-response-serializer.js";
import { CurrentCalendarProjectPlanningResponseSerializer } from "./current-calendar-project-planning-response-serializer.js";
import { CurrentCalendarProjectPlanningResponseExceptionsItemSerializer } from "./current-calendar-project-planning-response-exceptions-item-serializer.js";

export const SchedulingResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  "SchedulingController_gantt.anyOf.0": UncalculatedGanttResponseSerializer,
  "SchedulingController_gantt.anyOf.1": CalculatedGanttResponseSerializer,
  "SchedulingController_gantt.anyOf.1.properties.items.items":
    CalculatedGanttResponseItemsItemSerializer,
  "SchedulingController_gantt.anyOf.1.properties.dependencies.items":
    CalculatedGanttResponseDependenciesItemSerializer,
  "SchedulingController_runs.items": RunsScheduleResponseItemSerializer,
  SchedulePlanningController_calculate:
    CalculateProjectPlanningResponseSerializer,
  SchedulingController_run: RunScheduleResponseSerializer,
  "SchedulingController_item.anyOf.1": ItemScheduleResponseSerializer,
  ScheduleItemsController_override: CalculateProjectPlanningResponseSerializer,
  "SchedulingController_overrides.items":
    OverridesScheduleResponseItemSerializer,
  ScheduleItemsController_dependency: DependencyScheduleItemResponseSerializer,
  ScheduleItemsController_removeDependency:
    CalculateProjectPlanningResponseSerializer,
  ScheduleItemsController_restore: CalculateProjectPlanningResponseSerializer,
  SchedulePlanningController_planning:
    PlanningProjectPlanningResponseSerializer,
  SchedulePlanningController_currentCalendar:
    CurrentCalendarProjectPlanningResponseSerializer,
  "SchedulePlanningController_currentCalendar.properties.exceptions.items":
    CurrentCalendarProjectPlanningResponseExceptionsItemSerializer,
  SchedulePlanningController_calendar:
    CalculateProjectPlanningResponseSerializer,
};
