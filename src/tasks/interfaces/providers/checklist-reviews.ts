import type { saveReviewNote } from '../../services/checklists/save-review-note.js';

export interface ChecklistReviewsOperations {
  saveReviewNote: typeof saveReviewNote;
}
