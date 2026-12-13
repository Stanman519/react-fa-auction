// Pure helpers for the All-Sport Draft UI (unit tested in msdUtils.test.ts).

/** Display name is a placeholder — change it here (pool names live in the DB). */
export const MSD_GAME_NAME = "All-Sport Draft";
export const MSD_ROUTE = "/msd";

/** 1-based overall pick → round + 1-based draft slot. Odd rounds ascend, even rounds descend. */
export function snakeSlot(overallPick: number, memberCount: number): { round: number; slot: number; pickInRound: number } {
  const round = Math.floor((overallPick - 1) / memberCount) + 1;
  const pickInRound = ((overallPick - 1) % memberCount) + 1;
  const slot = round % 2 === 1 ? pickInRound : memberCount + 1 - pickInRound;
  return { round, slot, pickInRound };
}

/** "3.07" style pick label. */
export function pickLabel(overallPick: number, memberCount: number): string {
  if (memberCount < 1) return `#${overallPick}`;
  const { round, pickInRound } = snakeSlot(overallPick, memberCount);
  return `${round}.${String(pickInRound).padStart(2, "0")}`;
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** Placement range → label: Champion, Runner-up, 3rd–4th, T5 (ties shown as range for brackets). */
export function placeLabel(from?: number | null, to?: number | null): string {
  if (from == null) return "";
  const t = to ?? from;
  if (from === 1 && t === 1) return "Champion";
  if (from === 2 && t === 2) return "Runner-up";
  if (from === t) return ordinal(from);
  return `${ordinal(from)}–${ordinal(t)}`;
}

/** Golf finish label: "T5" when tied, "5" otherwise, "MC" for no finish. */
export function finishLabel(pos?: number | null, tied?: boolean): string {
  if (pos == null) return "MC";
  return `${tied ? "T" : ""}${pos}`;
}

export function formatPoints(p: number): string {
  return Number.isInteger(p) ? String(p) : p.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

/** Countdown text for ms remaining: "1d 4h", "11:59:02", "4:05", "0:00". */
export function formatCountdown(ms: number): string {
  if (ms <= 0) return "0:00";
  const total = Math.floor(ms / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatClockMinutes(min: number): string {
  if (min % 1440 === 0) return `${min / 1440}d`;
  if (min % 60 === 0) return `${min / 60}h`;
  if (min > 60) return `${Math.floor(min / 60)}h ${min % 60}m`;
  return `${min}m`;
}

/** Short date like "Apr 8" from an ISO date (yyyy-mm-dd), timezone-safe. */
export function shortDate(iso?: string | null): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Today as yyyy-mm-dd (local). */
export function todayIso(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

/** Stable accent color per sports league code (falls back to a hash). */
const LEAGUE_COLORS: Record<string, string> = {
  NFL: "#4f8cff",
  NBA: "#ff7a45",
  MLB: "#e04b5a",
  NHL: "#7fd1ff",
  MLS: "#5bd48c",
  WNBA: "#ff9f1c",
  CFB: "#c58cff",
  CBB: "#ffd166",
  GOLF: "#9be564",
  UCL: "#6ea8ff",
};
export function leagueColor(code: string): string {
  if (LEAGUE_COLORS[code]) return LEAGUE_COLORS[code];
  let h = 0;
  for (const c of code) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 70% 65%)`;
}

/** Days from a status + dates to the "upcoming / live / final" timeline bar position (0–1) for today. */
export function seasonProgress(startsOn?: string, endsOn?: string, now: Date = new Date()): number {
  if (!startsOn || !endsOn) return 0;
  const s = Date.parse(startsOn), e = Date.parse(endsOn);
  if (!(e > s)) return 0;
  return Math.min(1, Math.max(0, (now.getTime() - s) / (e - s)));
}

/** American odds for display: 450 → "+450", -120 → "-120". */
export function formatOdds(american?: number | null): string {
  if (american == null || american === 0) return "";
  return american > 0 ? `+${american}` : `${american}`;
}

/** Parses American odds ("+450", "450", "-120"). null when not valid (|n| < 100); 0 = clear. */
export function parseOdds(raw: string): number | null {
  const t = raw.trim().replace(/,/g, "");
  if (!/^[+-]?\d+$/.test(t)) return null;
  const n = Number(t);
  if (n !== 0 && Math.abs(n) < 100) return null; // American odds are ≥ 100 in magnitude
  return n;
}

/** Best first: normalized title probability (unpriced last), then per-sport default rank, then name. */
export function compareByValue(
  a: { titleProb?: number | null; defaultRank?: number | null; name: string },
  b: { titleProb?: number | null; defaultRank?: number | null; name: string },
): number {
  return (b.titleProb ?? -1) - (a.titleProb ?? -1) || (a.defaultRank ?? 1e9) - (b.defaultRank ?? 1e9) || a.name.localeCompare(b.name);
}
