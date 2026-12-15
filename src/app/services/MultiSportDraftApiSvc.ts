import { axiosInstance } from "./axiosInstance";
import { URL } from "./AuctionApiSvc";
import {
  Catalog,
  DraftState,
  FieldCompetitor,
  GolfLeaderboard,
  OddsRefreshResult,
  OwnerSearchResult,
  PoolHome,
  PoolSettingsRequest,
  PoolSummary,
  SeasonDetail,
  TemplateEntry,
} from "../models/MultiSportDraftDTOs";

// All-Sport Draft API (route prefix "msd" = neutral code name; display name lives in MSD_GAME_NAME).
const base = () => `${URL}/msd`;
const get = async <T,>(path: string): Promise<T> => (await axiosInstance.get<T>(`${base()}${path}`)).data;
const post = async <T,>(path: string, body?: unknown): Promise<T> => (await axiosInstance.post<T>(`${base()}${path}`, body ?? {})).data;
const put = async <T,>(path: string, body?: unknown): Promise<T> => (await axiosInstance.put<T>(`${base()}${path}`, body ?? {})).data;
const del = async <T,>(path: string): Promise<T> => (await axiosInstance.delete<T>(`${base()}${path}`)).data;

const MsdApi = {
  // Pools
  myPools: () => get<PoolSummary[]>("/pools"),
  join: (code: string) => post<{ poolId: number; alreadyMember: boolean }>(`/join/${encodeURIComponent(code.trim())}`),
  home: (poolId: number) => get<PoolHome>(`/pools/${poolId}`),
  golf: (poolId: number) => get<GolfLeaderboard | null>(`/pools/${poolId}/golf`),

  // Draft room
  draftState: (poolId: number) => get<DraftState>(`/pools/${poolId}/draft`),
  field: (poolId: number) => get<FieldCompetitor[]>(`/pools/${poolId}/field`),
  pick: (poolId: number, overallPick: number, competitorId: number) =>
    post(`/pools/${poolId}/picks`, { overallPick, competitorId }),

  // Commissioner
  setOrder: (poolId: number, body: { random: boolean; poolUserIds?: number[] }) => put<number[]>(`/pools/${poolId}/order`, body),
  start: (poolId: number) => post(`/pools/${poolId}/start`),
  pause: (poolId: number) => post(`/pools/${poolId}/pause`),
  resume: (poolId: number) => post(`/pools/${poolId}/resume`),
  undo: (poolId: number) => post(`/pools/${poolId}/undo`),
  settings: (poolId: number, body: PoolSettingsRequest) => put(`/pools/${poolId}/settings`, body),
  replaceMember: (poolId: number, poolUserId: number, newOwnerId: number) =>
    put(`/pools/${poolId}/members/${poolUserId}/owner`, { newOwnerId }),
  setCommissioner: (poolId: number, poolUserId: number, value: boolean) =>
    put(`/pools/${poolId}/members/${poolUserId}/commissioner/${value}`),
  removeMember: (poolId: number, poolUserId: number) => del(`/pools/${poolId}/members/${poolUserId}`),
  searchOwners: (q: string) => get<OwnerSearchResult[]>(`/owners?q=${encodeURIComponent(q)}`),

  // Admin: pools
  allPools: () => get<PoolSummary[]>("/admin/pools"),
  createPool: (body: { name: string; year: number; rounds?: number; pickClockMinutes?: number; joinAsCommissioner: boolean }) =>
    post<{ poolId: number; joinCode: string }>("/admin/pools", body),

  // Admin: catalog
  catalog: () => get<Catalog>("/admin/catalog"),
  season: (seasonId: number) => get<SeasonDetail>(`/admin/seasons/${seasonId}`),
  upsertSeason: (body: {
    id?: number; sportLeagueId: number; label: string; startsOn?: string | null; endsOn?: string | null; status?: string; subPointTableId?: number;
  }) => put<{ id: number }>("/admin/seasons", body),
  upsertRound: (seasonId: number, body: {
    id?: number; code: string; name: string; roundOrder: number; placeFrom: number; placeTo: number; feedMatch?: string;
  }) => put(`/admin/seasons/${seasonId}/rounds`, body),
  deleteRound: (seasonId: number, roundId: number) => del(`/admin/seasons/${seasonId}/rounds/${roundId}`),
  upsertEvent: (seasonId: number, body: {
    id?: number; name: string; eventOrder: number; startsOn?: string | null; endsOn?: string | null; status?: string; externalId?: string;
  }) => put(`/admin/seasons/${seasonId}/events`, body),
  deleteEvent: (seasonId: number, eventId: number) => del(`/admin/seasons/${seasonId}/events/${eventId}`),
  setField: (
    seasonId: number,
    entries: {
      competitorId: number;
      defaultRank?: number | null;
      displayName?: string | null;
      /** null/omitted = keep, 0 = clear */
      titleOdds?: number | null;
      conference?: string | null;
      division?: string | null;
      remove?: boolean;
    }[],
  ) =>
    put(`/admin/seasons/${seasonId}/field`, entries),
  copyField: (seasonId: number, fromSeasonId: number) => post<{ added: number }>(`/admin/seasons/${seasonId}/copy-field/${fromSeasonId}`),
  upsertCompetitor: (body: { id?: number; sportLeagueId: number; name: string; abbrev?: string; logo?: string; addToSeasonId?: number }) =>
    put<{ id: number }>("/admin/competitors", body),
  template: (year: number) => get<TemplateEntry[]>(`/admin/templates/${year}`),
  setTemplate: (year: number, entries: { sportLeagueId: number; seasonId: number; minPicks: number; remove?: boolean }[]) =>
    put(`/admin/templates/${year}`, entries),

  refreshOdds: (year: number, overwriteManual: boolean) => post<OddsRefreshResult>("/admin/odds/refresh", { year, overwriteManual }),

  // Admin: results
  setElimination: (seasonId: number, competitorId: number, body: { roundId?: number | null; isChampion: boolean; decidedOn: string }) =>
    put(`/admin/seasons/${seasonId}/eliminations/${competitorId}`, body),
  deleteElimination: (seasonId: number, competitorId: number) => del(`/admin/seasons/${seasonId}/eliminations/${competitorId}`),
  setEventResults: (eventId: number, entries: { competitorId: number; finishPos?: number | null }[]) =>
    put(`/admin/events/${eventId}/results`, entries),
  recompute: (seasonId: number) => post(`/admin/seasons/${seasonId}/recompute`),
};

export default MsdApi;
