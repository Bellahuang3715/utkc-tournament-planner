import { getTournamentEndpointFromRouter } from "../components/utils/util";
import type {
  TournamentBody,
  TournamentResponse,
  TournamentsResponse,
  TournamentStatusBody,
  TournamentUpdateBody,
} from "../interfaces/tournament";
import type {
  DashboardPreviewTokenResponse,
  ScorekeeperRedeemBody,
  ScorekeeperRedeemResponse,
  ScorekeeperTokenResponse,
} from "../openapi/types.gen";
import {
  createAxios,
  createPublicAxios,
  getTournamentByEndpointName,
  handleRequestError,
} from "./adapter";

export async function createTournament(
  organizer: string,
  name: string,
  location: string,
  description: string,
  start_time: string,
  dashboard_public: boolean,
  auto_assign_courts: boolean,
) {
  try {
    const axiosInstance = await createAxios();
    const body: TournamentBody = {
      organizer,
      name,
      location,
      description,
      start_time,
      dashboard_public,
      auto_assign_courts,
      dashboard_endpoint: "",
    };
    return await axiosInstance.post<TournamentResponse>("tournaments", body);
  } catch (error: any) {
    handleRequestError(error);
    throw error;
  }
}

export async function setTournamentStatus(
  tournament_id: number,
  status: TournamentStatusBody["status"],
) {
  try {
    const axiosInstance = await createAxios();
    const body: TournamentStatusBody = { status };
    return await axiosInstance.put(`tournaments/${tournament_id}/status`, body);
  } catch (error: any) {
    handleRequestError(error);
    throw error;
  }
}

export async function deleteTournament(tournament_id: number) {
  const axiosInstance = await createAxios();
  return axiosInstance.delete(`tournaments/${tournament_id}`);
}

export async function updateTournament(
  tournament_id: number,
  name: string,
  dashboard_public: boolean,
  dashboard_endpoint: string,
  auto_assign_courts: boolean,
  start_time: string,
) {
  try {
    const axiosInstance = await createAxios();
    const body: TournamentUpdateBody = {
      name,
      dashboard_public,
      dashboard_endpoint,
      auto_assign_courts,
      start_time,
    };
    return await axiosInstance.put<TournamentResponse>(`tournaments/${tournament_id}`, body);
  } catch (error: any) {
    handleRequestError(error);
    throw error;
  }
}

export async function rotateDashboardPreviewToken(tournament_id: number) {
  try {
    const axiosInstance = await createAxios();
    return await axiosInstance.post<DashboardPreviewTokenResponse>(
      `tournaments/${tournament_id}/dashboard_preview_token`
    );
  } catch (error: any) {
    handleRequestError(error);
    throw error;
  }
}

export async function getScorekeeperToken(tournament_id: number) {
  try {
    const axiosInstance = await createAxios();
    return await axiosInstance.get<ScorekeeperTokenResponse>(
      `tournaments/${tournament_id}/scorekeeper-token`
    );
  } catch (error: any) {
    handleRequestError(error);
    throw error;
  }
}

export async function rotateScorekeeperToken(tournament_id: number) {
  try {
    const axiosInstance = await createAxios();
    return await axiosInstance.post<ScorekeeperTokenResponse>(
      `tournaments/${tournament_id}/scorekeeper-token`
    );
  } catch (error: any) {
    handleRequestError(error);
    throw error;
  }
}

export async function clearScorekeeperToken(tournament_id: number) {
  try {
    const axiosInstance = await createAxios();
    return await axiosInstance.delete(
      `tournaments/${tournament_id}/scorekeeper-token`
    );
  } catch (error: any) {
    handleRequestError(error);
    throw error;
  }
}

export async function redeemScorekeeperCode(token: string) {
  const axiosInstance = await createPublicAxios();
  const body: ScorekeeperRedeemBody = { token };
  return axiosInstance.post<ScorekeeperRedeemResponse>('scorekeeping/redeem', body);
}

export function getTournamentResponseByEndpointName() {
  const endpointName = getTournamentEndpointFromRouter();
  const swrTournamentsResponse = getTournamentByEndpointName(endpointName);

  return swrTournamentsResponse.data?.data;
}
