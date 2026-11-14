import { requireFound } from '../../../common/errors/domain-error.js';
import type { ICreatedChecklistIdentity } from '../../interfaces/created-checklist-identity.interface.js';

/** Writer results follow input order, independent of later database reads or rank sorting. */
export function mapCreatedChecklistIds(
  inputs: readonly { localId: string }[],
  entries: readonly ICreatedChecklistIdentity[],
): Map<string, string> {
  return new Map(
    inputs.map((input, index) => [
      input.localId,
      requireFound(entries[index]).id,
    ]),
  );
}
