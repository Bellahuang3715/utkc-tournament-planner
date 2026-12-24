import { createAxios, handleRequestError } from './adapter';
import type { CourtBody, CourtReorderBody, CourtsResponse, SingleCourtResponse } from '../interfaces/court';

export async function createCourt(tournament_id: number, name: string) {
  try {
    const axiosInstance = await createAxios();
    const body: CourtBody = { name };
    return await axiosInstance.post<SingleCourtResponse>(`tournaments/${tournament_id}/courts`, body);
  } catch (error: any) {
    handleRequestError(error);
  }
}

export async function updateCourt(tournament_id: number, court_id: number, name: string) {
  try {
    const axiosInstance = await createAxios();
    const body: CourtBody = { name };
    return await axiosInstance.put<SingleCourtResponse>(`tournaments/${tournament_id}/courts/${court_id}`, body);
  } catch (error: any) {
    handleRequestError(error);
  }
}

export async function reorderCourts(tournament_id: number, court_ids: number[]) {
  try {
    const axiosInstance = await createAxios();
    const body: CourtReorderBody = { court_ids };
    return await axiosInstance.put<CourtsResponse>(`tournaments/${tournament_id}/courts/reorder`, body);
  } catch (error: any) {
    handleRequestError(error);
  }
}

export async function deleteCourt(tournament_id: number, court_id: number) {
  try {
    const axiosInstance = await createAxios();
    return await axiosInstance.delete(`tournaments/${tournament_id}/courts/${court_id}`);
  } catch (error: any) {
    handleRequestError(error);
  }
}
