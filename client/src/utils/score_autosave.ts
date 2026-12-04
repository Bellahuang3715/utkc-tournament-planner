/** Slot identity for an expanded bracket. Placeholders count as empty. */
const UNOCCUPIED = new Set(["", "—", "TBD"]);

export type SlotSnapshot = {
  id?: string | null;
  score?: string | null;
};

export function occupantId(id: string | null | undefined): string {
  const raw = (id ?? "").trim();
  return UNOCCUPIED.has(raw) ? "" : raw;
}

/** Who occupies each slot, ignoring trailing blanks the bracket widget pads in. */
export function occupancySignature(slots: SlotSnapshot[]): string {
  const ids = slots.map((slot) => occupantId(slot.id));
  while (ids.length > 0 && ids[ids.length - 1] === "") ids.pop();
  return ids.join("\0");
}

/** Typed scores only. Trailing blanks are ignored so padding does not look dirty. */
export function scoreSignature(slots: SlotSnapshot[]): string {
  const scores = slots.map((slot) => (slot.score ?? "").trim());
  while (scores.length > 0 && scores[scores.length - 1] === "") scores.pop();
  return scores.join("\0");
}

export function occupancyChanged(prev: string, slots: SlotSnapshot[]): boolean {
  return occupancySignature(slots) !== prev;
}

/** True when the sheet differs from the last successful save. */
export function draftIsDirty(
  slots: SlotSnapshot[],
  savedOccupancy: string,
  savedScores: string,
): boolean {
  return (
    occupancySignature(slots) !== savedOccupancy ||
    scoreSignature(slots) !== savedScores
  );
}
