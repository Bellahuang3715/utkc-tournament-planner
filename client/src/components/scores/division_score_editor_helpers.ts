import { EXPANDED_SIZES_INDIVIDUALS, EXPANDED_SIZES_TEAMS } from "tournament-brackets-ui";

import type { BracketUITeamSlot } from "../../services/bracket";

export type BracketUiMode = "view" | "fillable";
export type ExpandedSize = (typeof EXPANDED_SIZES_INDIVIDUALS)[number];

export type PlayoffStage = {
  /** Tab value, e.g. `playoff-finals`. */
  key: string;
  size: ExpandedSize;
  labelKey: string;
  labelDefault: string;
};

const EXPANDED_SIZE_SET = new Set<number>([
  ...EXPANDED_SIZES_TEAMS,
  ...EXPANDED_SIZES_INDIVIDUALS,
]);

export const AUTOSAVE_DELAY_MS = 400;

/** Single Finals tab; slot count = number of groups (when that size is supported). */
export function getFinalsStage(numGroups: number): PlayoffStage | null {
  if (numGroups < 2 || !EXPANDED_SIZE_SET.has(numGroups)) return null;
  return {
    key: "playoff-finals",
    size: numGroups as ExpandedSize,
    labelKey: "finals",
    labelDefault: "Finals",
  };
}

export function emptyPlayoffPlayers(size: number) {
  return Array.from({ length: size }, () => ({
    id: "",
    name: "",
    club: null as string | null,
    score: "",
  }));
}

export function emptyPlayoffTeams(size: number): BracketUITeamSlot[] {
  return Array.from({ length: size }, () => ({ id: "" }));
}

export function groupTabValue(bracketId: number) {
  return `group-${bracketId}`;
}

export function isPlayoffTab(tab: string) {
  return tab.startsWith("playoff-");
}
