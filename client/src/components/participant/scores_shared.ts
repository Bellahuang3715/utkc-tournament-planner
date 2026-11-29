import type { ScoreStatus } from '../../utils/score_status';

export type GroupOverview = {
  bracketId: number;
  index: number;
  title: string | null;
  numPlayers: number;
  status: ScoreStatus;
};

export function groupLabel(bracket: { title?: string | null; index: number }) {
  return bracket.title?.trim() || `Group ${bracket.index}`;
}

export function parseRouteId(value: string | string[] | undefined): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  return Number(value);
}
