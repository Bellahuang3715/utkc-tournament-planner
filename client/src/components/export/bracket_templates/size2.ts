import type { BracketPlayerTemplateMap, BracketTeamTemplateMap } from "./types";

/**
 * Cell maps for `public/templates/bracket_players/2-player.xlsx`.
 */
export const BRACKET_TEMPLATE_2: BracketPlayerTemplateMap = {
  file: "2-player.xlsx",
  expanded: {
    sheet: "Full", openingSlots: [
      { id: "A5", score: "B5", name: "A7" },
      { id: "A19", score: "B19", name: "A21" },
    ]
  },
};

/**
 * Cell maps for `public/templates/bracket_teams/2-team.xlsx`.
 * Teams only need `name` cells (no id/score).
 */
export const BRACKET_TEAM_TEMPLATE_2: BracketTeamTemplateMap = {
  file: "2-team.xlsx",
  expanded: {
    sheet: "Full", openingSlots: [
      { name: "A5" },
      { name: "A19" },
    ]
  },
};
