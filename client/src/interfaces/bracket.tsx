import type {
  BracketWithPlayersCreate,
  BracketWithTeamsCreate,
  PlayerSlot,
  TeamSlot,
} from "../openapi/types.gen";

/** API shapes come from the generated OpenAPI client. */
export type {
  Bracket,
  BracketCellsResponse,
  BracketEditLock,
  BracketEditLocksResponse,
  BracketResponse,
  BracketsResponse,
  BracketsWithPlayersResponse,
  BracketsWithTeamsResponse,
  BracketWithPlayers,
  BracketWithPlayersCreate,
  BracketWithTeams,
  BracketWithTeamsCreate,
  PlayerBracketCell,
  PlayerSlot,
  TeamBracketCell,
  TeamBracketCellsResponse,
  TeamSlot,
} from "../openapi/types.gen";

/** Bracket editor layout; not an API field. */
export type ViewMode = "booklet" | "poster";

export type BracketPlayerSlot = PlayerSlot;
export type BracketTeamSlot = TeamSlot;
export type BracketCreatePayload = BracketWithPlayersCreate;
export type BracketTeamsCreatePayload = BracketWithTeamsCreate;
