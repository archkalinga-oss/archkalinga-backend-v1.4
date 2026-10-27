import type { PublicResponseConstructor } from "../../common/serializers/interfaces/public-response-constructor.js";
import { HistoryChecklistResponseItemSerializer } from "./history-checklist-response-item-serializer.js";
import { HistoryChecklistResponseItemEvidenceItemSerializer } from "./history-checklist-response-item-evidence-item-serializer.js";
import { HistoryChecklistResponseItemNotesItemSerializer } from "./history-checklist-response-item-notes-item-serializer.js";
import { NoteChecklistResponseVariant2Serializer } from "./note-checklist-response-variant2-serializer.js";
import { EditChecklistResponseSerializer } from "./edit-checklist-response-serializer.js";

export const ChecklistsResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  "ChecklistController_history.items": HistoryChecklistResponseItemSerializer,
  "ChecklistController_history.items.properties.evidence.items":
    HistoryChecklistResponseItemEvidenceItemSerializer,
  "ChecklistController_history.items.properties.notes.items":
    HistoryChecklistResponseItemNotesItemSerializer,
  "ChecklistController_note.anyOf.0":
    HistoryChecklistResponseItemNotesItemSerializer,
  "ChecklistController_note.anyOf.1": NoteChecklistResponseVariant2Serializer,
  ChecklistController_edit: EditChecklistResponseSerializer,
  "ChecklistController_historyPage.anyOf.0.items":
    HistoryChecklistResponseItemEvidenceItemSerializer,
  "ChecklistController_historyPage.anyOf.1.items":
    HistoryChecklistResponseItemNotesItemSerializer,
};
