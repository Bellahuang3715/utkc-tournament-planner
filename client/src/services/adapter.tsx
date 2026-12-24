import { showErrorNotification } from '../components/utils/error_notification';
import type Axios from 'axios';
import { AxiosError, AxiosInstance, AxiosResponse } from 'axios';
import useSWR, { SWRResponse } from 'swr';

import type { ScoreOverviewResponse, TournamentScoreOverviewResponse } from '../openapi/types.gen';
import {
  getEditSessionIdForRequests,
  getScorekeeperTokenForCurrentPath,
} from '../utils/scorekeeper_access';

// TODO: This is a workaround for the fact that axios is not properly typed.
const axios: typeof Axios = require('axios').default;

/** Pull a human-readable detail string from an Axios/FastAPI error response. */
export function getErrorDetail(error: unknown): string | null {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response
    ?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { loc?: unknown[]; msg?: string };
    if (typeof first?.msg === 'string') {
      const loc = Array.isArray(first.loc)
        ? first.loc.slice(1).join(' - ')
        : '';
      return loc ? `${loc}: ${first.msg}` : first.msg;
    }
  }
  return null;
}

export function handleRequestError(response: AxiosError) {
  const message = response.code === 'ERR_NETWORK'
    ? 'Could not reach the server. Please try again.'
    : getErrorDetail(response) ?? 'The request failed. Please try again.';
  showErrorNotification(message);
}

export function requestSucceeded(result: AxiosResponse | AxiosError | null | undefined) {
  // @ts-ignore
  return result != null && result.name !== 'AxiosError';
}

export function getBaseApiUrl() {
  return process.env.NEXT_PUBLIC_API_BASE_URL != null
    ? process.env.NEXT_PUBLIC_API_BASE_URL
    : 'http://localhost:8400';
}

type TokenUser = {
  uid: string;
  getIdTokenResult: (
    forceRefresh?: boolean
  ) => Promise<{ token: string; expirationTime: string }>;
};

type CachedToken = { uid: string; value: string; expiresAt: number };

let cachedToken: CachedToken | null = null;
let sharedClient: AxiosInstance | null = null;
let publicClient: AxiosInstance | null = null;

function sharedAxios(): AxiosInstance {
  const baseURL = getBaseApiUrl();
  if (!sharedClient) {
    sharedClient = axios.create({
      baseURL,
      headers: { Accept: 'application/json' },
    });
    sharedClient.interceptors.request.use(async (config) => {
      const headers = await authHeaders();
      for (const [key, value] of Object.entries(headers)) {
        config.headers.set(key, value);
      }
      return config;
    });
  }
  if (sharedClient.defaults.baseURL !== baseURL) {
    sharedClient.defaults.baseURL = baseURL;
  }
  return sharedClient;
}

async function cachedIdToken(user: TokenUser): Promise<string> {
  const now = Date.now();
  if (
    cachedToken &&
    cachedToken.uid === user.uid &&
    cachedToken.expiresAt - now > 60_000
  ) {
    return cachedToken.value;
  }
  const result = await user.getIdTokenResult(false);
  cachedToken = {
    uid: user.uid,
    value: result.token,
    expiresAt: new Date(result.expirationTime).getTime(),
  };
  return result.token;
}

/** Bearer token is cached; Firebase itself loads only when a signed-in request needs it. */
async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const scorekeeperToken = getScorekeeperTokenForCurrentPath();
  const editSessionId = getEditSessionIdForRequests();
  if (scorekeeperToken) {
    headers['X-Scorekeeper-Token'] = scorekeeperToken;
  }
  if (editSessionId) {
    headers['X-Edit-Session-Id'] = editSessionId;
  }

  const { auth } = await import('./firebase');
  const user = auth?.currentUser ?? null;
  if (user) {
    headers.Authorization = `Bearer ${await cachedIdToken(user)}`;
    return headers;
  }
  if (scorekeeperToken) return headers;
  throw new Error('User is not authenticated');
}

export async function createAxios() {
  await authHeaders();
  return sharedAxios();
}

/** Unauthenticated axios for participant / preview site. */
export function createPublicAxios() {
  const baseURL = getBaseApiUrl();
  if (!publicClient || publicClient.defaults.baseURL !== baseURL) {
    publicClient = axios.create({
      baseURL,
      headers: { Accept: 'application/json' },
    });
  }
  return Promise.resolve(publicClient);
}

export async function awaitRequestAndHandleError(
  requestFunction: (instance: AxiosInstance) => Promise<AxiosResponse>,
  options?: { notify?: boolean },
): Promise<AxiosError | AxiosResponse> {
  const notify = options?.notify !== false;
  try {
    const instance = await createAxios();
    return await requestFunction(instance);
  } catch (exc: any) {
    if (exc.name === 'AxiosError') {
      if (notify) handleRequestError(exc);
      return exc;
    }
    throw exc;
  }
}

const fetcher = async (url: string) => {
  const axiosInstance = await createAxios();
  return axiosInstance.get(url).then((res: { data: any }) => res.data);
};

const publicFetcher = async (url: string) => {
  const axiosInstance = await createPublicAxios();
  return axiosInstance.get(url).then((res: { data: any }) => res.data);
};

export function getClubs(): SWRResponse {
  return useSWR('clubs', fetcher);
}

export function getTournamentByEndpointName(tournament_endpoint_name: string): SWRResponse {
  return useSWR(`tournaments?endpoint_name=${tournament_endpoint_name}`, fetcher);
}

export function getTournamentById(tournament_id: number): SWRResponse {
  return useSWR(`tournaments/${tournament_id}`, fetcher);
}

export function getPublicTournamentByEndpoint(
  endpoint: string | null | undefined,
  preview: string | null | undefined
): SWRResponse {
  const qs = preview ? `?preview=${encodeURIComponent(preview)}` : '';
  const key = endpoint ? `public/tournaments/${endpoint}${qs}` : null;
  return useSWR(key, publicFetcher);
}

function publicTournamentKey(
  endpoint: string | null | undefined,
  preview: string | null | undefined,
  path: string
): string | null {
  if (!endpoint) return null;
  const qs = preview ? `?preview=${encodeURIComponent(preview)}` : '';
  return `public/tournaments/${encodeURIComponent(endpoint)}/${path}${qs}`;
}

export function usePublicScoreOverview(endpoint: string, preview: string | null) {
  return useSWR<ScoreOverviewResponse, AxiosError>(
    publicTournamentKey(endpoint, preview, 'score-overview'),
    publicFetcher,
    {
      refreshInterval: 15_000,
      shouldRetryOnError: (error) => error.response?.status !== 403 && error.response?.status !== 404,
    }
  );
}

export function getPublicPlayers(
  endpoint: string | null | undefined,
  preview: string | null | undefined
): SWRResponse {
  return useSWR(publicTournamentKey(endpoint, preview, 'players'), publicFetcher);
}

export function getPublicCourts(
  endpoint: string | null | undefined,
  preview: string | null | undefined
): SWRResponse {
  return useSWR(publicTournamentKey(endpoint, preview, 'courts'), publicFetcher);
}

export function getPublicDivisions(
  endpoint: string | null | undefined,
  preview: string | null | undefined
): SWRResponse {
  return useSWR(publicTournamentKey(endpoint, preview, 'divisions'), publicFetcher);
}

export function getPublicResults(
  endpoint: string | null | undefined,
  preview: string | null | undefined
): SWRResponse {
  return useSWR(publicTournamentKey(endpoint, preview, 'results'), publicFetcher, {
    refreshInterval: 15_000,
  });
}

export function getPublicScheduleTimetable(
  endpoint: string | null | undefined,
  preview: string | null | undefined
): SWRResponse {
  return useSWR(publicTournamentKey(endpoint, preview, 'schedule_timetable'), publicFetcher);
}

export function getPublicPlayerDivisions(
  endpoint: string | null | undefined,
  preview: string | null | undefined,
  playerId: number | null
): SWRResponse {
  const path = playerId != null ? `players/${playerId}/divisions` : '';
  return useSWR(
    playerId != null ? publicTournamentKey(endpoint, preview, path) : null,
    publicFetcher
  );
}

export function getPublicPlayerMatchAssignments(
  endpoint: string | null | undefined,
  preview: string | null | undefined,
  playerId: number | null
): SWRResponse {
  const path = playerId != null ? `players/${playerId}/assignments` : '';
  return useSWR(
    playerId != null ? publicTournamentKey(endpoint, preview, path) : null,
    publicFetcher
  );
}

export function getPublicMatchDirectory(
  endpoint: string | null | undefined,
  preview: string | null | undefined
): SWRResponse {
  return useSWR(publicTournamentKey(endpoint, preview, 'match-directory'), publicFetcher);
}

export function getPublicDivisionBracketsWithPlayers(
  endpoint: string | null | undefined,
  preview: string | null | undefined,
  divisionId: number | null
): SWRResponse {
  const path =
    divisionId != null ? `divisions/${divisionId}/brackets/with-players` : '';
  return useSWR(
    divisionId != null ? publicTournamentKey(endpoint, preview, path) : null,
    publicFetcher
  );
}

export function getPublicDivisionBracketsWithTeams(
  endpoint: string | null | undefined,
  preview: string | null | undefined,
  divisionId: number | null
): SWRResponse {
  const path =
    divisionId != null ? `divisions/${divisionId}/brackets/with-teams` : '';
  return useSWR(
    divisionId != null ? publicTournamentKey(endpoint, preview, path) : null,
    publicFetcher
  );
}

export function getPublicDivisionBracketCells(
  endpoint: string | null | undefined,
  preview: string | null | undefined,
  divisionId: number | null
): SWRResponse {
  const path = divisionId != null ? `divisions/${divisionId}/bracket-cells` : '';
  return useSWR(
    divisionId != null ? publicTournamentKey(endpoint, preview, path) : null,
    publicFetcher,
    { refreshInterval: 10_000 }
  );
}

export function getPublicDivisionScoreGroups(
  endpoint: string | null | undefined,
  preview: string | null | undefined,
  divisionId: number | null
): SWRResponse {
  const path = divisionId != null ? `divisions/${divisionId}/score-groups` : '';
  return useSWR(
    divisionId != null ? publicTournamentKey(endpoint, preview, path) : null,
    publicFetcher,
    { refreshInterval: 10_000 }
  );
}

export function getPublicDivisionBracketView(
  endpoint: string | null | undefined,
  preview: string | null | undefined,
  divisionId: number | null
): SWRResponse {
  const path = divisionId != null ? `divisions/${divisionId}/bracket-view` : '';
  return useSWR(
    divisionId != null ? publicTournamentKey(endpoint, preview, path) : null,
    publicFetcher
  );
}

export function getPublicDivisionTeamBracketCells(
  endpoint: string | null | undefined,
  preview: string | null | undefined,
  divisionId: number | null
): SWRResponse {
  const path =
    divisionId != null ? `divisions/${divisionId}/team-bracket-cells` : '';
  return useSWR(
    divisionId != null ? publicTournamentKey(endpoint, preview, path) : null,
    publicFetcher,
    { refreshInterval: 10_000 }
  );
}

export function getTournaments(): SWRResponse {
  return useSWR('tournaments', fetcher);
}

export function getPlayerFields(tournament_id: number): SWRResponse {
  const key = `tournaments/${tournament_id}/player_fields`;
  return useSWR(key, fetcher);
}

export function getPlayers(tournament_id: number, not_in_team: boolean = false): SWRResponse {
  return useSWR(
    `tournaments/${tournament_id}/players?not_in_team=${not_in_team}`,
    fetcher
  );
}

export function getTeams(tournament_id: number | null): SWRResponse {
  return useSWR(
    tournament_id == null ? null : `tournaments/${tournament_id}/teams`,
    fetcher
  );
}

export function getTeamCategories(tournament_id: number | null): SWRResponse {
  return useSWR(
    tournament_id == null
      ? null
      : `tournaments/${tournament_id}/team_categories`,
    fetcher,
  );
}

export function getTeamsLive(tournament_id: number | null): SWRResponse {
  return useSWR(tournament_id == null ? null : `tournaments/${tournament_id}/teams`, fetcher, {
    refreshInterval: 5_000,
  });
}

export function getScoreOverview(tournament_id: number | null) {
  return useSWR<TournamentScoreOverviewResponse, AxiosError>(
    tournament_id != null && Number.isFinite(tournament_id)
      ? `tournaments/${tournament_id}/score-overview`
      : null,
    fetcher,
    { refreshInterval: 10_000 },
  );
}

export function getDivisions(tournament_id: number | null): SWRResponse {
  return useSWR(
    tournament_id != null && Number.isFinite(tournament_id)
      ? `tournaments/${tournament_id}/divisions`
      : null,
    fetcher
  );
}

export function getTournamentResults(tournament_id: number | null): SWRResponse {
  return useSWR(
    tournament_id != null && Number.isFinite(tournament_id)
      ? `tournaments/${tournament_id}/results`
      : null,
    fetcher,
    { refreshInterval: 10_000 },
  );
}

export function getIndividualsMemberships(tournament_id: number | null): SWRResponse {
  return useSWR(
    tournament_id != null && Number.isFinite(tournament_id)
      ? `tournaments/${tournament_id}/individuals-memberships`
      : null,
    fetcher
  );
}

export function getDivisionPlayers(division_id: number): SWRResponse {
  return useSWR(
    `divisions/${division_id}/players`,
    fetcher
  );
}

export function getDivisionTeams(division_id: number): SWRResponse {
  return useSWR(
    division_id ? `divisions/${division_id}/teams` : null,
    fetcher
  );
}

export function getDivisionBrackets(division_id: number): SWRResponse {
  return useSWR(
    `divisions/${division_id}/brackets`,
    fetcher
  );
}

export function getDivisionLock(division_id: number | null): SWRResponse {
  return useSWR(
    division_id != null && Number.isFinite(division_id)
      ? `divisions/${division_id}/lock`
      : null,
    fetcher
  );
}

export function getCourts(tournament_id: number): SWRResponse {
  return useSWR(`tournaments/${tournament_id}/courts`, fetcher);
}

export function getCourtsLive(tournament_id: number): SWRResponse {
  return useSWR(`tournaments/${tournament_id}/courts`, fetcher, {
    refreshInterval: 60_000,
  });
}

export function getScheduleTimetable(tournament_id: number): SWRResponse {
  return useSWR(`tournaments/${tournament_id}/schedule_timetable`, fetcher);
}

export async function uploadTournamentLogo(tournament_id: number, file: any) {
  const bodyFormData = new FormData();
  bodyFormData.append('file', file, file.name);

  const axiosInstance = await createAxios();
  return axiosInstance.post(`tournaments/${tournament_id}/logo`, bodyFormData);
}

export async function removeTournamentLogo(tournament_id: number) {
  const axiosInstance = await createAxios();
  return axiosInstance.post(`tournaments/${tournament_id}/logo`);
}
