import { Box } from "@mui/material";
import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import MsdApi from "../../../services/MultiSportDraftApiSvc";
import { useDraftHub } from "../../../signalR/draftSignalR";
import { GolfLeaderboard, PoolHome, StandingPick, StandingRow } from "../../../models/MultiSportDraftDTOs";
import { A, dfs } from "../../nonAuction/terminal/tokens";
import { TActionButton, TLabel, TPanel, TTabsHeader } from "../../nonAuction/terminal";
import { ErrorLine, LeagueChip, Logo, MsdShell, SectionTitle, useLoad } from "./msdUi";
import {
  finishLabel,

  formatPoints,
  leagueColor,
  MSD_ROUTE,
  ordinal,
  placeLabel,
  seasonProgress,
  shortDate,
} from "./msdUtils";

type Tab = "standings" | "mine" | "timeline" | "golf" | "rules";

export function MsdPoolHome() {
  const { poolId: idParam } = useParams();
  const poolId = Number(idParam);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as Tab) || "standings";
  const home = useLoad(() => MsdApi.home(poolId), [poolId]);
  const hasGolf = home.data?.leagues.some((l) => l.scoringMethod === "aggregate-events") ?? false;
  const golf = useLoad<GolfLeaderboard | null>(() => (tab === "golf" ? MsdApi.golf(poolId) : Promise.resolve(null)), [poolId, tab]);
  useDraftHub(poolId, () => {
    home.reload();
    if (tab === "golf") golf.reload();
  });

  const h = home.data;
  const drafting = h && (h.status === "drafting" || h.status === "paused" || h.status === "setup");
  const tabs = [
    { label: "Standings", value: "standings" },
    { label: "My Picks", value: "mine" },
    { label: "Timeline", value: "timeline" },
    ...(hasGolf ? [{ label: "Golf", value: "golf" }] : []),
    { label: "Rules", value: "rules" },
  ];

  return (
    <MsdShell>
      <ErrorLine error={home.error} />
      {!h ? (
        home.loading && <TLabel>Loading…</TLabel>
      ) : (
        <>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1, mb: 1.5 }}>
            <Box>
              <Box sx={{ fontSize: dfs(22), fontWeight: 800 }}>{h.name}</Box>
              <TLabel>
                {h.year} · {h.standings.length} members · {h.rounds} rounds
                {h.joinCode && (
                  <>
                    {" · join code "}
                    <Box component="span" sx={{ color: A.lime, userSelect: "all" }}>
                      {h.joinCode}
                    </Box>
                  </>
                )}
              </TLabel>
            </Box>
            <TActionButton variant={drafting ? "lime" : "ghost"} onClick={() => navigate(`${MSD_ROUTE}/${poolId}/draft`)}>
              {h.status === "setup" ? "Draft lobby" : drafting ? "Draft room" : "Draft board"}
            </TActionButton>
          </Box>
          <Box sx={{ mx: { xs: -1.5, md: 0 }, mb: 2 }}>
            <TTabsHeader tabs={tabs} currentValue={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} />
          </Box>
          {tab === "standings" && <StandingsTable home={h} />}
          {tab === "mine" && <MyPicksBySport home={h} />}
          {tab === "timeline" && <SeasonTimeline home={h} />}
          {tab === "golf" && <GolfBoard data={golf.data} loading={golf.loading} error={golf.error} home={h} />}
          {tab === "rules" && <Rules home={h} />}
        </>
      )}
    </MsdShell>
  );
}

const stateColor = (p: StandingPick) => (p.state === "placed" ? A.lime : p.state === "out" ? A.textMute : A.text);

function PickLine({ p }: { p: StandingPick }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5, borderBottom: `1px solid ${A.line}` }}>
      <LeagueChip code={p.leagueCode} dim={p.state === "out"} sx={{ minWidth: 40, textAlign: "center" }} />
      <Logo src={p.logo} size={20} />
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          color: stateColor(p),
          textDecoration: p.state === "out" ? "line-through" : "none",
          fontSize: dfs(13),
        }}
      >
        {p.competitorName}
      </Box>
      <TLabel tone={p.state === "placed" ? "lime" : "mute"} size={9}>
        {p.state === "placed" ? placeLabel(p.placeFrom, p.placeTo) : p.state === "out" ? "OUT" : "ALIVE"}
      </TLabel>
      <Box sx={{ fontFamily: A.mono, fontWeight: 700, width: 44, textAlign: "right", color: p.points > 0 ? A.lime : A.textMute }}>
        {formatPoints(p.points)}
      </Box>
    </Box>
  );
}

/** placeCounts[i] = picks whose placement starts at place i+1; sum a band [from, nextFrom). */
const bandCount = (counts: number[], from: number, nextFrom?: number) =>
  counts.slice(from - 1, nextFrom ? nextFrom - 1 : undefined).reduce((s, n) => s + n, 0);

function StandingsTable({ home }: { home: PoolHome }) {
  const [open, setOpen] = useState<number | null>(null);
  const bands = useMemo(() => {
    // Place-band starts for the count columns (1, 2, 3, 5 …) — derived from the points table.
    const out: number[] = [];
    let last: number | null = null;
    for (const r of home.pointsTable) {
      if (r.points !== last) out.push(r.place);
      last = r.points;
    }
    return out;
  }, [home.pointsTable]);

  return (
    <TPanel sx={{ p: { xs: 0, md: 0 } }}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "36px 1fr 56px 64px", md: `48px 1fr ${bands.map(() => "44px").join(" ")} 60px 80px` },
          px: 1.5,
          py: 1,
          borderBottom: `1px solid ${A.lineBold}`,
          fontFamily: A.mono,
          fontSize: 10,
          color: A.textMute,
          letterSpacing: "0.08em",
        }}
      >
        <span>#</span>
        <span>MEMBER</span>
        {bands.map((b) => (
          <Box key={b} component="span" sx={{ display: { xs: "none", md: "block" }, textAlign: "center" }}>
            {b === 1 ? "1ST" : ordinal(b).toUpperCase()}
          </Box>
        ))}
        <Box component="span" sx={{ textAlign: "center" }}>
          ALIVE
        </Box>
        <Box component="span" sx={{ textAlign: "right" }}>
          PTS
        </Box>
      </Box>
      {home.standings.map((r: StandingRow) => {
        const mine = r.poolUserId === home.myPoolUserId;
        const isOpen = open === r.poolUserId;
        return (
          <Box key={r.poolUserId} sx={{ borderBottom: `1px solid ${A.line}` }}>
            <Box
              onClick={() => setOpen(isOpen ? null : r.poolUserId)}
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "36px 1fr 56px 64px", md: `48px 1fr ${bands.map(() => "44px").join(" ")} 60px 80px` },
                alignItems: "center",
                px: 1.5,
                py: 1.25,
                cursor: "pointer",
                background: mine ? A.limeDim : "transparent",
                "&:hover": { background: mine ? A.limeDim : A.panel2 },
              }}
            >
              <Box sx={{ fontFamily: A.mono, fontWeight: 700, color: r.rank === 1 ? A.lime : A.textDim }}>{r.rank}</Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                {r.avatar && <Box component="img" src={r.avatar} alt="" sx={{ width: 24, height: 24, borderRadius: "50%" }} />}
                <Box sx={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.displayName}</Box>
                <Box component="span" sx={{ color: A.textMute, fontSize: 10 }}>
                  {isOpen ? "▾" : "▸"}
                </Box>
              </Box>
              {bands.map((b, i) => {
                const n = bandCount(r.placeCounts, b, bands[i + 1]);
                return (
                  <Box key={b} sx={{ display: { xs: "none", md: "block" }, textAlign: "center", fontFamily: A.mono, color: n ? A.text : A.textMute }}>
                    {n}
                  </Box>
                );
              })}
              <Box sx={{ textAlign: "center", fontFamily: A.mono, color: A.textDim }}>{r.alive}</Box>
              <Box sx={{ textAlign: "right", fontFamily: A.mono, fontWeight: 800, fontSize: dfs(16) }}>{formatPoints(r.points)}</Box>
            </Box>
            {isOpen && (
              <Box sx={{ px: { xs: 1.5, md: 6 }, pb: 1.5 }}>
                {r.picks.length === 0 ? <TLabel>No picks yet.</TLabel> : r.picks.map((p) => <PickLine key={p.overallPick} p={p} />)}
              </Box>
            )}
          </Box>
        );
      })}
      {home.standings.length === 0 && (
        <Box sx={{ p: 2 }}>
          <TLabel>No members yet.</TLabel>
        </Box>
      )}
    </TPanel>
  );
}

function MyPicksBySport({ home }: { home: PoolHome }) {
  const me = home.standings.find((s) => s.poolUserId === home.myPoolUserId);
  if (!me) return <TLabel>You're not a member of this pool.</TLabel>;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.5 }}>
      {[...home.leagues]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((l) => {
          const picks = me.picks.filter((p) => p.sportLeagueId === l.sportLeagueId);
          const pts = picks.reduce((s, p) => s + p.points, 0);
          return (
            <TPanel key={l.sportLeagueId} sx={{ borderTop: `2px solid ${leagueColor(l.code)}` }}>
              <SectionTitle
                right={
                  <Box sx={{ fontFamily: A.mono, fontWeight: 700, color: pts > 0 ? A.lime : A.textMute }}>{formatPoints(pts)} pts</Box>
                }
              >
                {l.name} · {l.seasonLabel} · {l.seasonStatus}
              </SectionTitle>
              {picks.length === 0 ? (
                <TLabel tone={l.minPicks > 0 ? "amber" : "mute"}>{l.minPicks > 0 ? `Need ${l.minPicks}` : "None drafted"}</TLabel>
              ) : (
                picks.map((p) => <PickLine key={p.overallPick} p={p} />)
              )}
            </TPanel>
          );
        })}
    </Box>
  );
}

function SeasonTimeline({ home }: { home: PoolHome }) {
  const rows = [...home.timeline].sort((a, b) => (a.endsOn ?? "9999").localeCompare(b.endsOn ?? "9999"));
  return (
    <TPanel>
      <SectionTitle>Season calendar · sorted by finish</SectionTitle>
      {rows.map((t) => {
        const prog = t.status === "final" ? 1 : seasonProgress(t.startsOn, t.endsOn);
        const c = leagueColor(t.code);
        return (
          <Box
            key={t.seasonId}
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "52px 1fr 64px", md: "64px 160px 1fr 120px 90px" },
              alignItems: "center",
              gap: 1.5,
              py: 1,
              borderBottom: `1px solid ${A.line}`,
            }}
          >
            <LeagueChip code={t.code} sx={{ textAlign: "center" }} />
            <Box sx={{ display: { xs: "none", md: "block" }, fontSize: dfs(13) }}>
              {t.name} <span style={{ color: A.textMute }}>{t.label}</span>
            </Box>
            <Box>
              <Box sx={{ height: 6, background: A.panel2, border: `1px solid ${A.line}`, position: "relative" }}>
                <Box sx={{ position: "absolute", inset: 0, width: `${prog * 100}%`, background: t.status === "final" ? A.textMute : c }} />
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mt: 0.5, fontFamily: A.mono, fontSize: 10, color: A.textMute }}>
                <span>{shortDate(t.startsOn)}</span>
                <span>{shortDate(t.endsOn)}</span>
              </Box>
            </Box>
            <Box sx={{ display: { xs: "none", md: "block" }, fontFamily: A.mono, fontSize: 11, color: A.textDim }}>
              {t.draftedPlaced}/{t.drafted} drafted scored
            </Box>
            <TLabel tone={t.status === "live" ? "lime" : t.status === "final" ? "mute" : "dim"} sx={{ textAlign: "right" }}>
              {t.status}
            </TLabel>
          </Box>
        );
      })}
    </TPanel>
  );
}

function GolfBoard({
  data,
  loading,
  error,
  home,
}: {
  data?: GolfLeaderboard | null;
  loading: boolean;
  error: string | null;
  home: PoolHome;
}) {
  // Default to everyone who scored: undrafted golfers ahead of yours are why yours sit lower.
  const [draftedOnly, setDraftedOnly] = useState(false);
  const names = useMemo(() => Object.fromEntries(home.standings.map((s) => [s.poolUserId, s.displayName])), [home.standings]);
  if (error) return <ErrorLine error={error} />;
  if (!data) return <TLabel>{loading ? "Loading…" : "No golf season in this pool."}</TLabel>;
  const lines = data.lines.filter((l) => !draftedOnly || l.draftedByPoolUserId);
  const events = [...data.events].sort((a, b) => a.eventOrder - b.eventOrder);
  const cols = `44px minmax(140px,1fr) ${events.map(() => "64px").join(" ")} 64px minmax(90px,140px)`;
  return (
    <TPanel sx={{ p: { xs: 0, md: 0 }, overflowX: "auto" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", p: 1.5 }}>
        <TLabel>
          Majors {data.label} · {data.status === "final" ? "final" : "provisional"}
        </TLabel>
        <TActionButton dense variant="ghost" onClick={() => setDraftedOnly((v) => !v)}>
          {draftedOnly ? "Show all" : "Drafted only"}
        </TActionButton>
      </Box>
      <Box sx={{ minWidth: 520 }}>
        <Box sx={{ display: "grid", gridTemplateColumns: cols, px: 1.5, py: 0.75, fontFamily: A.mono, fontSize: 10, color: A.textMute, borderBottom: `1px solid ${A.lineBold}` }}>
          <span>POS</span>
          <span>GOLFER</span>
          {events.map((e) => (
            <Box key={e.id} component="span" sx={{ textAlign: "center" }} title={e.name}>
              {e.name.replace(/^(The |U\.S\. )/, "").slice(0, 6).toUpperCase()}
            </Box>
          ))}
          <Box component="span" sx={{ textAlign: "right" }}>
            PTS
          </Box>
          <Box component="span" sx={{ textAlign: "right" }}>
            OWNER
          </Box>
        </Box>
        {lines.map((l) => (
          <Box
            key={l.competitorId}
            sx={{
              display: "grid",
              gridTemplateColumns: cols,
              alignItems: "center",
              px: 1.5,
              py: 0.75,
              borderBottom: `1px solid ${A.line}`,
              background: l.draftedByPoolUserId && l.draftedByPoolUserId === home.myPoolUserId ? A.limeDim : "transparent",
            }}
          >
            <Box sx={{ fontFamily: A.mono, color: l.rank <= 8 ? A.lime : A.textDim }}>
              {l.subPoints > 0 ? (l.rankTo > l.rank ? `T${l.rank}` : l.rank) : "–"}
            </Box>
            <Box sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: dfs(13) }}>{l.name}</Box>
            {events.map((e) => {
              const c = l.byEvent[e.id];
              return (
                <Box key={e.id} sx={{ textAlign: "center", fontFamily: A.mono, fontSize: 12, color: c?.subPoints ? A.text : A.textMute }}>
                  {c ? finishLabel(c.finishPos, c.tied) : e.status === "upcoming" ? "" : "–"}
                </Box>
              );
            })}
            <Box sx={{ textAlign: "right", fontFamily: A.mono, fontWeight: 700 }}>{formatPoints(l.subPoints)}</Box>
            <Box sx={{ textAlign: "right", fontSize: 12, color: A.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {l.draftedByPoolUserId ? names[l.draftedByPoolUserId] ?? "" : ""}
            </Box>
          </Box>
        ))}
        {lines.length === 0 && (
          <Box sx={{ p: 2 }}>
            <TLabel>No golfers drafted yet.</TLabel>
          </Box>
        )}
      </Box>
    </TPanel>
  );
}

function Rules({ home }: { home: PoolHome }) {
  const li = { mb: 0.75, color: A.textDim, fontSize: dfs(13), lineHeight: 1.5 } as const;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.5 }}>
      <TPanel>
        <SectionTitle>How it works</SectionTitle>
        <Box component="ul" sx={{ pl: 2, m: 0 }}>
          <Box component="li" sx={li}>Snake draft, {home.rounds} rounds. Each pick is a team (or a golfer) from one of the sports below.</Box>
          <Box component="li" sx={li}>You must draft at least the minimum from every sport. Picks that would make that impossible are greyed out.</Box>
          <Box component="li" sx={li}>When your clock runs out, the best available legal pick is made for you.</Box>
          <Box component="li" sx={li}>Your teams score by how far they go in their playoffs. Ties share the points of the places they cover.</Box>
          <Box component="li" sx={li}>Golf: each major awards sub-points (8/5/3/3/2×4/1×8). The season's top golfers by total score like a playoff.</Box>
          <Box component="li" sx={li}>
            Tiebreaks: most 1st places, then 2nds…; then most points from your earliest rounds; then commissioner.
          </Box>
        </Box>
      </TPanel>
      <TPanel>
        <SectionTitle>Points</SectionTitle>
        {home.pointsTable.map((p) => (
          <Box key={p.place} sx={{ display: "flex", justifyContent: "space-between", py: 0.4, borderBottom: `1px solid ${A.line}`, fontFamily: A.mono }}>
            <span style={{ color: A.textDim }}>{placeLabel(p.place, p.place)}</span>
            <span style={{ fontWeight: 700 }}>{formatPoints(p.points)}</span>
          </Box>
        ))}
        <Box sx={{ mt: 2 }}>
          <SectionTitle>Sports</SectionTitle>
          {[...home.leagues]
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((l) => (
              <Box key={l.sportLeagueId} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.4 }}>
                <LeagueChip code={l.code} sx={{ minWidth: 44, textAlign: "center" }} />
                <Box sx={{ flex: 1, fontSize: dfs(13) }}>
                  {l.name} {l.seasonLabel}
                </Box>
                <TLabel>min {l.minPicks}</TLabel>
              </Box>
            ))}
        </Box>
      </TPanel>
    </Box>
  );
}

