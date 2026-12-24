import type { BracketPlayerTemplateMap, BracketTeamTemplateMap } from "./types";

/**
 * Cell maps for `public/templates/bracket_players/12-player.xlsx`.
 */
export const BRACKET_TEMPLATE_12: BracketPlayerTemplateMap = {
  file: "12-player.xlsx",
  expanded: {
    sheet: "Full",
    openingSlots: [
      { id: "A4", score: "B4", name: "A6" },
      { id: "A8", score: "B8", name: "A10" },
      { id: "A14", score: "B14", name: "A16" },
      { id: "A18", score: "B18", name: "A20" },
      { id: "A25", score: "B25", name: "A27" },
      { id: "A29", score: "B29", name: "A31" },
      { id: "A34", score: "B34", name: "A36" },
      { id: "A38", score: "B38", name: "A40" },
      { id: "E10", score: "F10", name: "E12" },
      { id: "E20", score: "F20", name: "E22" },
      { id: "E31", score: "F31", name: "E33" },
      { id: "E40", score: "F40", name: "E42" },
    ],
  },
};

/**
 * Cell maps for `public/templates/bracket_teams/12-team.xlsx`.
 * Teams only need `name` cells (no id/score).
 */
export const BRACKET_TEAM_TEMPLATE_12: BracketTeamTemplateMap = {
  file: "12-team.xlsx",
  expanded: {
    sheet: "Full", openingSlots: [
      { name: "A4" },
      { name: "A8" },
      { name: "A14" },
      { name: "A18" },
      { name: "A25" },
      { name: "A29" },
      { name: "A34" },
      { name: "A38" },
      { name: "D10" },
      { name: "D20" },
      { name: "D31" },
      { name: "D40" },
    ]
  },
};
