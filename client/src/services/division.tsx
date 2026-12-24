import { createAxios, handleRequestError } from './adapter';
import type {
  DivisionCreateValues,
  DivisionPlayersResponse,
  DivisionTeamsResponse,
  DivisionUpdateValues,
} from '../interfaces/division';
import type {
  BracketsResponse,
  DivisionPlayersAttachBody,
  DivisionPlayersDetachBody,
  DivisionsResponse,
  DivisionTeamsAttachBody,
  DivisionTeamsDetachBody,
} from '../openapi/types.gen';
import type { ScheduleBlock } from '../interfaces/schedule_timetable';
import { estimateBlockMins } from '../utils/schedule_timetable';

export async function createDivision(values: DivisionCreateValues) {
  try {
    const axios = await createAxios();
    return await axios.post('divisions', values);
  } catch (err: any) {
    // Callers show inline WarningAlert for expected conflicts (duplicate name/prefix).
    return err;
  }
}

export async function updateDivision(division_id: number, values: DivisionUpdateValues) {
  try {
    const axios = await createAxios();
    return await axios.put(`divisions/${division_id}`, values);
  } catch (err: any) {
    handleRequestError(err);
    return err;
  }
}

export async function deleteDivision(division_id: number) {
  try {
    const axios = await createAxios();
    return await axios.delete(`divisions/${division_id}`);
  } catch (err: any) {
    return handleRequestError(err);
  }
}

export async function addPlayersToDivision(division_id: number, player_ids: Array<number | string>, bias_player_ids?: Array<number | string>) {
  try {
    const axios = await createAxios();
    const body: DivisionPlayersAttachBody = {
      player_ids: player_ids.map((x) => Number(x)),
      bias_player_ids: (bias_player_ids ?? []).map(Number),
    };
    return await axios.post(`divisions/${division_id}/players`, body);
  } catch (err: any) {
    // Callers show inline WarningAlert for expected conflicts (one-division / codes).
    return err;
  }
}

export async function removePlayersFromDivision(
  division_id: number,
  player_ids: Array<number | string>,
) {
  try {
    const axios = await createAxios();
    const body: DivisionPlayersDetachBody = {
      player_ids: player_ids.map((x) => Number(x)),
    };
    return await axios.delete(`divisions/${division_id}/players`, {
      data: body,
    });
  } catch (err: any) {
    return handleRequestError(err);
  }
}

export async function fetchDivisionPlayers(division_id: number) {
  try {
    const axios = await createAxios();
    return await axios.get<DivisionPlayersResponse>(
      `divisions/${division_id}/players`
    );
  } catch (err: any) {
    handleRequestError(err);
    throw err; // <-- IMPORTANT: keep return type consistent
  }
}

export async function addTeamsToDivision(
  division_id: number,
  team_ids: number[],
  bias_team_ids?: number[]
) {
  try {
    const axios = await createAxios();
    const body: DivisionTeamsAttachBody = {
      team_ids,
      bias_team_ids: bias_team_ids ?? [],
    };
    return await axios.post(`divisions/${division_id}/teams`, body);
  } catch (err: any) {
    return handleRequestError(err);
  }
}

export async function removeTeamsFromDivision(
  division_id: number,
  team_ids: Array<number | string>,
) {
  try {
    const axios = await createAxios();
    const body: DivisionTeamsDetachBody = {
      team_ids: team_ids.map((x) => Number(x)),
    };
    return await axios.delete(`divisions/${division_id}/teams`, {
      data: body,
    });
  } catch (err: any) {
    return handleRequestError(err);
  }
}

export async function fetchDivisionTeams(division_id: number) {
  try {
    const axios = await createAxios();
    return await axios.get<DivisionTeamsResponse>(
      `divisions/${division_id}/teams`
    );
  } catch (err: any) {
    handleRequestError(err);
    throw err;
  }
}

/** Fetch all division–bracket blocks for the schedule timetable (divisions + brackets, no players/teams). */
export async function fetchScheduleBlocks(tournamentId: number): Promise<ScheduleBlock[]> {
  const axiosInstance = await createAxios();
  const divRes = await axiosInstance.get<DivisionsResponse>(`tournaments/${tournamentId}/divisions`);
  const divisions = divRes.data?.data ?? [];
  const blocks: ScheduleBlock[] = [];
  await Promise.all(
    divisions.map(async (div) => {
      const bracketRes = await axiosInstance.get<BracketsResponse>(`divisions/${div.id}/brackets`);
      const brackets = bracketRes.data?.data ?? [];
      brackets.forEach((b) => {
        const numPlayers = Number(b.num_players ?? 0);
        const matchMins = Number(div.duration_mins ?? 0);
        const marginMins = Number(div.margin_mins ?? 0);
        const minsPerPlayer = matchMins + marginMins;
        const estimatedMins = estimateBlockMins(matchMins, marginMins, numPlayers);
        blocks.push({
          kind: 'division',
          divisionId: div.id,
          bracketId: b.id,
          divisionName: div.name,
          bracketName: b.title?.trim() ? b.title : `Group ${b.index}`,
          numPlayers,
          minsPerPlayer,
          estimatedMins,
        });
      });
    })
  );
  return blocks;
}
