import {
  awaitRequestAndHandleError,
  createAxios,
  handleRequestError,
} from "./adapter";
import type { SingleTeamResponse, TeamBody } from "../interfaces/team";

function teamBody(
  code: string,
  player_ids: string[],
  club_ids: number[],
  category_id: number,
  positions?: Record<string, string>,
): TeamBody {
  return {
    code,
    club_ids,
    club_id: club_ids[0] ?? null,
    category_id,
    player_ids: player_ids.map((id) => Number(id)),
    positions: positions && Object.keys(positions).length > 0 ? positions : null,
  };
}

export async function createTeam(
  tournament_id: number,
  code: string,
  player_ids: string[],
  club_ids: number[],
  category_id: number,
  positions?: Record<string, string>,
) {
  // Callers show inline WarningAlert — do not also toast.
  return awaitRequestAndHandleError(
    async (axios) =>
      axios.post<SingleTeamResponse>(
        `tournaments/${tournament_id}/teams`,
        teamBody(code, player_ids, club_ids, category_id, positions),
      ),
    { notify: false },
  );
}

export async function deleteTeam(tournament_id: number, team_id: number) {
  try {
    const axiosInstance = await createAxios();
    return await axiosInstance.delete(
      `tournaments/${tournament_id}/teams/${team_id}`,
    );
  } catch (error: any) {
    handleRequestError(error);
  }
}

export async function updateTeam(
  tournament_id: number,
  team_id: number,
  code: string,
  player_ids: string[],
  club_ids: number[],
  category_id: number,
  positions?: Record<string, string>,
) {
  // Callers show inline WarningAlert — do not also toast.
  return awaitRequestAndHandleError(
    async (axios) =>
      axios.put<SingleTeamResponse>(
        `tournaments/${tournament_id}/teams/${team_id}`,
        teamBody(code, player_ids, club_ids, category_id, positions),
      ),
    { notify: false },
  );
}
