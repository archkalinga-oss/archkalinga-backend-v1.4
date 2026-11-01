import type { ChecklistReviewsOperations } from '../../interfaces/providers/checklist-reviews.js';
import type { ValueProvider } from '@nestjs/common';
import { saveReviewNote } from '../../services/checklists/save-review-note.js';

export const CHECKLIST_REVIEWS = Symbol('CHECKLIST_REVIEWS');

export const checklistReviews: ChecklistReviewsOperations = { saveReviewNote };

export const checklistReviewsProvider: ValueProvider<typeof checklistReviews> =
  {
    provide: CHECKLIST_REVIEWS,
    useValue: checklistReviews,
  };
