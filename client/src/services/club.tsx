import { createAxios, handleRequestError } from "./adapter";
import type { ClubCreateBody, ClubResponse, ClubUpdateBody } from "../interfaces/club";

export async function createClub(values: ClubCreateBody) {
  const axios = await createAxios();
  return axios.post<ClubResponse>("clubs", values);
}

export async function deleteClub(club_id: number) {
  try {
    const axios = await createAxios();
    return await axios.delete(`clubs/${club_id}`);
  } catch (err: any) {
    return handleRequestError(err);
  }
}

export async function updateClub(club_id: number, values: ClubUpdateBody) {
  const axios = await createAxios();
  return axios.put<ClubResponse>(`clubs/${club_id}`, values);
}
