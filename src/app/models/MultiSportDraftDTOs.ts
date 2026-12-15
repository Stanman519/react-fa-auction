// All-Sport Draft DTOs — mirror free-agency-auction-api/FreeAgencyAuctionAPI/MultiSportDraft/MsdDtos.cs (camelCase).

export type DraftStatus = "setup" | "drafting" | "paused" | "drafted" | "final";
export type SeasonStatus = "upcoming" | "live" | "final";

export interface DraftMember {
  poolUserId: number;
  ownerId: number;
  displayName: string;
  avatar?: string;
  slot?: number | null;
  isCommissioner: boolean;
  picksMade: number;
  /** sportLeagueId → picks still owed */
  unfilled: Record<number, number>;
}

export interface DraftLeague {
  sportLeagueId: number;
  code: string;
  name: string;
  logo?: string;
  sortOrder: number;
  seasonId: number;
  seasonLabel: string;
  seasonStatus: SeasonStatus;
  startsOn?: string;
  endsOn?: string;
  minPicks: number;
  fieldSize: number;
  available: number;
  scoringMethod: "bracket" | "aggregate-events";
}

export interface DraftPick {
  overallPick: number;
  round: number;
  poolUserId: number;
  sportLeagueId: number;
  seasonId: number;
  competitorId: number;
  competitorName: string;
  abbrev?: string;
  logo?: string;
  isAutopick: boolean;
  byCommissioner: boolean;
  pickedAt: string;
}

export interface DraftState {
  poolId: number;
  name: string;
  year: number;
  status: DraftStatus;
  rounds: number;
  currentPick: number;
  totalPicks: number;
  currentRound?: number;
  onTheClockPoolUserId?: number;
  clockStartedAt?: string;
  clockExpiresAt?: string;
  pausedRemainingSec?: number;
  pickClockMinutes: number;
  quietStart?: string;
  quietEnd?: string;
  timeZone: string;
  serverNow: string;
  viewerPoolUserId?: number;
  viewerIsCommissioner: boolean;
  viewerIsAdmin: boolean;
  members: DraftMember[];
  leagues: DraftLeague[];
  picks: DraftPick[];
  /** sportLeagueId → null if legal for the member on the clock, else the reason */
  onClockLegality: Record<number, string | null>;
}

export interface FieldCompetitor {
  competitorId: number;
  sportLeagueId: number;
  seasonId: number;
  name: string;
  abbrev?: string;
  logo?: string;
  color?: string;
  defaultRank?: number | null;
  shortName?: string | null;
  location?: string | null;
  nickname?: string | null;
  altColor?: string | null;
  logoDark?: string | null;
  country?: string | null;
  conference?: string | null;
  division?: string | null;
  /** American odds to win the title (+450 / -120). */
  titleOdds?: number | null;
  /** Title probability normalized within its season (field sums to 1). Cross-sport sort key. */
  titleProb?: number | null;
  oddsUpdatedAt?: string | null;
}

export interface PoolSummary {
  poolId: number;
  name: string;
  year: number;
  status: DraftStatus;
  memberCount: number;
  myPoolUserId?: number;
  isCommissioner: boolean;
  myTurn: boolean;
  clockExpiresAt?: string;
  joinCode?: string;
}

export interface StandingPick {
  round: number;
  overallPick: number;
  sportLeagueId: number;
  leagueCode: string;
  competitorId: number;
  competitorName: string;
  logo?: string;
  placeFrom?: number | null;
  placeTo?: number | null;
  points: number;
  state: "alive" | "placed" | "out";
}

export interface StandingRow {
  poolUserId: number;
  ownerId: number;
  displayName: string;
  avatar?: string;
  rank: number;
  points: number;
  placeCounts: number[];
  alive: number;
  picks: StandingPick[];
}

export interface TimelineSeason {
  sportLeagueId: number;
  code: string;
  name: string;
  seasonId: number;
  label: string;
  status: SeasonStatus;
  startsOn?: string;
  endsOn?: string;
  drafted: number;
  draftedPlaced: number;
  placementsDecided: number;
}

export interface PoolHome {
  poolId: number;
  name: string;
  year: number;
  status: DraftStatus;
  rounds: number;
  joinCode?: string;
  myPoolUserId?: number;
  isCommissioner: boolean;
  isAdmin: boolean;
  pointsTable: { place: number; points: number }[];
  standings: StandingRow[];
  leagues: DraftLeague[];
  timeline: TimelineSeason[];
}

export interface GolfCell {
  finishPos?: number | null;
  tied: boolean;
  subPoints: number;
}

export interface GolfLine {
  competitorId: number;
  name: string;
  subPoints: number;
  rank: number;
  rankTo: number;
  draftedByPoolUserId?: number | null;
  byEvent: Record<number, GolfCell>;
}

export interface GolfLeaderboard {
  seasonId: number;
  label: string;
  status: SeasonStatus;
  events: { id: number; name: string; eventOrder: number; status: SeasonStatus; startsOn?: string }[];
  lines: GolfLine[];
}

export interface PoolSettingsRequest {
  name?: string;
  rounds?: number;
  pickClockMinutes?: number;
  quietStart?: string;
  quietEnd?: string;
  timeZone?: string;
  groupMeBotId?: string;
  placementTableId?: number;
  leagues?: { sportLeagueId: number; seasonId: number; minPicks: number; remove?: boolean }[];
}

// ───────── Admin ─────────
export interface SportLeague {
  id: number;
  code: string;
  name: string;
  competitorType: "team" | "individual";
  scoringMethod: "bracket" | "aggregate-events";
  sortOrder: number;
  logo?: string;
  isActive: boolean;
}

export interface SeasonAdmin {
  id: number;
  sportLeagueId: number;
  leagueCode: string;
  leagueName: string;
  scoringMethod: "bracket" | "aggregate-events";
  label: string;
  startsOn?: string;
  endsOn?: string;
  status: SeasonStatus;
  subPointTableId?: number;
  fieldSize: number;
  decided: number;
}

export interface ScoringTable {
  id: number;
  name: string;
  kind: "placement" | "subpoints";
  places: { place: number; points: number }[];
}

export interface Catalog {
  leagues: SportLeague[];
  seasons: SeasonAdmin[];
  scoringTables: ScoringTable[];
  templateYears: number[];
}

export interface SeasonRound {
  id: number;
  seasonId: number;
  code: string;
  name: string;
  roundOrder: number;
  placeFrom: number;
  placeTo: number;
  feedMatch?: string;
}

export interface SeasonEvent {
  id: number;
  seasonId: number;
  name: string;
  eventOrder: number;
  startsOn?: string;
  endsOn?: string;
  status: SeasonStatus;
  externalId?: string;
}

export interface SeasonElimination {
  seasonId: number;
  competitorId: number;
  roundId?: number | null;
  isChampion: boolean;
  decidedOn: string;
  source: string;
}

export interface EventResult {
  eventId: number;
  competitorId: number;
  finishPos?: number | null;
  source: string;
}

export interface SeasonPlacement {
  seasonId: number;
  competitorId: number;
  placeFrom: number;
  placeTo: number;
  decidedOn: string;
}

export interface SeasonDetail {
  season: SeasonAdmin;
  rounds: SeasonRound[];
  events: SeasonEvent[];
  field: FieldCompetitor[];
  eliminations: SeasonElimination[];
  eventResults: EventResult[];
  placements: SeasonPlacement[];
}

export interface TemplateEntry {
  year: number;
  sportLeagueId: number;
  seasonId: number;
  minPicks: number;
}

export interface OwnerSearchResult {
  ownerId: number;
  displayName: string;
  avatar?: string;
}

// Admin: odds refresh (ESPN futures first, The Odds API fallback; MLS has no feed)
export interface OddsRefreshLeague {
  code: string;
  season: string;
  source: string | null;
  updated: number;
  cleared: number;
  keptManual: number;
  fieldSize: number;
  unmatched: string[];
  note: string | null;
}
export interface OddsRefreshResult {
  leagues: OddsRefreshLeague[];
  oddsApiConfigured: boolean;
  oddsApiCreditsRemaining: number | null;
  refreshedAt: string;
}
