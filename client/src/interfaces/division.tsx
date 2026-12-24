import type {
  DivisionCreateBody,
  DivisionUpdateBody,
  PlayerInDivision,
  TeamInDivision,
} from "../openapi/types.gen";

/** API shapes come from the generated OpenAPI client. */
export type {
  Division,
  DivisionCreateBody,
  DivisionPlayersResponse,
  DivisionResponse,
  DivisionTeamsResponse,
  DivisionType,
  DivisionUpdateBody,
  DivisionsResponse,
  IndividualsMembershipsResponse,
  IndividualsPlayerMembership,
  PlayerInDivision,
  TeamInDivision,
} from "../openapi/types.gen";

export type DivisionPlayer = PlayerInDivision;
export type DivisionTeam = TeamInDivision;
export type DivisionCreateValues = DivisionCreateBody;
export type DivisionUpdateValues = DivisionUpdateBody;

/** Create/edit form fields shared by individuals and teams divisions. */
export type DivisionFormValues = Pick<
  DivisionCreateBody,
  "name" | "prefix" | "duration_mins" | "margin_mins" | "division_type"
>;
