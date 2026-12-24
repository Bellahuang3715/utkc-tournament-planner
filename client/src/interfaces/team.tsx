import type { FullTeamWithPlayers } from "../openapi/types.gen";

/** API shapes come from the generated OpenAPI client. */
export type {
  FullTeamWithPlayers,
  PaginatedTeams,
  SingleTeamResponse,
  Team,
  TeamBody,
  TeamPlayer,
  TeamsWithPlayersResponse,
} from "../openapi/types.gen";

/** Team row returned by the teams list API, including roster. */
export type TeamInterface = FullTeamWithPlayers;
