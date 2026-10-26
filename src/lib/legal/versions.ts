import type { LegalDocument } from "../../types/auth";

export type LegalVersionState = "draft" | "current" | "scheduled" | "previous";

const isInEffect = (doc: LegalDocument, now: number) =>
  doc.status === "published" &&
  (!doc.effectiveDate || new Date(doc.effectiveDate).getTime() <= now);

/**
 * Where each version of one document stands. Participants see the newest
 * published version whose effective date has arrived ("current"); published
 * versions dated later are "scheduled". `versions` is newest first.
 */
export function legalVersionStates(
  versions: LegalDocument[],
  now = Date.now(),
): Map<string, LegalVersionState> {
  const states = new Map<string, LegalVersionState>();
  let currentFound = false;
  for (const doc of versions) {
    if (doc.status !== "published") {
      states.set(doc._id, "draft");
    } else if (!isInEffect(doc, now)) {
      states.set(doc._id, "scheduled");
    } else if (!currentFound) {
      states.set(doc._id, "current");
      currentFound = true;
    } else {
      states.set(doc._id, "previous");
    }
  }
  return states;
}

export const LEGAL_VERSION_STATE_LABELS: Record<LegalVersionState, string> = {
  draft: "draft",
  current: "published · current",
  scheduled: "published · scheduled",
  previous: "published · replaced",
};
