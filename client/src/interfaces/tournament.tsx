/** API shapes come from the generated OpenAPI client. */
export type {
  Tournament,
  TournamentBody,
  TournamentPublic,
  TournamentPublicResponse,
  TournamentResponse,
  TournamentsResponse,
  TournamentStatus,
  TournamentStatusBody,
  TournamentUpdateBody,
} from "../openapi/types.gen";

/** Tables that only need a tournament id. */
export interface TournamentMinimal {
  id: number;
}
