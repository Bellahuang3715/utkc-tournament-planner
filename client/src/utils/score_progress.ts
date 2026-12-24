/** Display helpers for completed/total scoring progress. */

export function groupsCompletedLabel(completed: number, total: number): string {
  if (total <= 0) return "No groups yet";
  const noun = total === 1 ? "group" : "groups";
  return `${completed}/${total} ${noun} completed`;
}

export function matchesCompletedLabel(completed: number, total: number): string {
  const noun = total === 1 ? "match" : "matches";
  return `${completed}/${total} ${noun} completed`;
}

export function completedGroupCount(
  groups: Array<{ status: string }> | undefined,
  fallback = 0,
): number {
  if (!groups) return fallback;
  return groups.filter((group) => group.status === "completed").length;
}
