import {
  awaitRequestAndHandleError,
  createAxios,
  handleRequestError,
} from "./adapter";
import type { SingleTeamCategoryResponse, TeamCategoryBody } from "../interfaces/team_category";

export async function createTeamCategory(
  tournament_id: number,
  name: string,
  color: string,
) {
  try {
    const axiosInstance = await createAxios();
    const body: TeamCategoryBody = { name, color, position: 0 };
    return await axiosInstance.post<SingleTeamCategoryResponse>(
      `tournaments/${tournament_id}/team_categories`,
      body,
    );
  } catch (error: any) {
    return handleRequestError(error);
  }
}

export async function updateTeamCategory(
  tournament_id: number,
  categoryId: number,
  body: TeamCategoryBody,
) {
  return awaitRequestAndHandleError(async (axios) =>
    axios.put<SingleTeamCategoryResponse>(
      `tournaments/${tournament_id}/team_categories/${categoryId}`,
      body,
    ),
  );
}

export async function deleteTeamCategory(
  tournament_id: number,
  categoryId: number,
) {
  return awaitRequestAndHandleError(async (axios) =>
    axios.delete(
      `tournaments/${tournament_id}/team_categories/${categoryId}`,
    ),
  );
}
