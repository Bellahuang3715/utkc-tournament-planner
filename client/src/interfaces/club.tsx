/** API shapes come from the generated OpenAPI client. */
export type {
  Club,
  ClubCreateBody,
  ClubResponse,
  ClubsResponse,
  ClubUpdateBody,
} from "../openapi/types.gen";

import type { ClubCreateBody } from "../openapi/types.gen";

/** Club create/edit form; same fields as the API body. */
export type ClubFormValues = ClubCreateBody;
