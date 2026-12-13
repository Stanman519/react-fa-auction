import { Box, Dialog } from "@mui/material";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import MsdApi from "../../../services/MultiSportDraftApiSvc";
import { useDraftHub } from "../../../signalR/draftSignalR";
import { DraftLeague, DraftMember, DraftState, FieldCompetitor } from "../../../models/MultiSportDraftDTOs";
import { A, dfs } from "../../nonAuction/terminal/tokens";
import { MOBILE_BOTTOM_NAV_HEIGHT, TActionButton, TLabel, TPanel, useIsMobile } from "../../nonAuction/terminal";
import { CountdownClock, ErrorLine, LeagueChip, Logo, MsdShell, SectionTitle, TInput, useAction, useLoad } from "./msdUi";
import { compareByValue, formatClockMinutes, formatOdds, leagueColor, MSD_ROUTE, pickLabel } from "./msdUtils";
import { MsdCommishPanel } from "./MsdCommishPanel";

type MobileTab = "clock" | "available" | "board" | "mine";

export function MsdDraftRoom() {
  const { poolId: idParam } = useParams();
  const poolId = Number(idParam);
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const state = useLoad(() => MsdApi.draftState(poolId), [poolId]);
  const field = useLoad(() => MsdApi.field(poolId), [poolId]);
  const connected = useDraftHub(poolId, () => state.reload());
  const [mobileTab, setMobileTab] = useState<MobileTab>("available");

  const s = state.data;
  if (!s) {
    return (
      <MsdShell>
        <ErrorLine error={state.error} />
        {state.loading && <TLabel>Loading draft…</TLabel>}
      </MsdShell>
    );
  }

  const leagues = [...s.leagues].sort((a, b) => a.sortOrder - b.sortOrder);
  const members = [...s.members].sort((a, b) => (a.slot ?? 99) - (b.slot ?? 99));
  const onClock = s.members.find((m) => m.poolUserId === s.onTheClockPoolUserId);
  const me = s.members.find((m) => m.poolUserId === s.viewerPoolUserId);
  const canManage = s.viewerIsCommissioner || s.viewerIsAdmin;
  const live = s.status === "drafting";
  const canPick = live && !!onClock && (onClock.poolUserId === s.viewerPoolUserId || canManage);

  const header = (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap", mb: 1.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
        <Box
          onClick={() => navigate(`${MSD_ROUTE}/${poolId}`)}
          sx={{ cursor: "pointer", color: A.textDim, fontFamily: A.mono, fontSize: 12, "&:hover": { color: A.text } }}
        >
          ← {s.name}
        </Box>
        <Box
          title={connected ? "Live" : "Reconnecting…"}
          sx={{ width: 8, height: 8, borderRadius: "50%", background: connected ? A.lime : A.amber, flexShrink: 0 }}
        />
      </Box>
      <TLabel tone="dim">
        {s.status === "setup"
          ? "Lobby"
          : s.status === "drafted" || s.status === "final"
            ? "Draft complete"
            : `Pick ${Math.min(s.currentPick, s.totalPicks)} of ${s.totalPicks} · Round ${s.currentRound ?? "-"} · ${formatClockMinutes(s.pickClockMinutes)} clock`}
      </TLabel>
    </Box>
  );

  const clockCard = <ClockCard s={s} onClock={onClock} me={me} />;
  const needs = me && s.status !== "setup" ? <NeedsCard s={s} member={me} leagues={leagues} /> : null;
  const available = (
    <AvailableList
      s={s}
      leagues={leagues}
      field={field.data ?? []}
      canPick={canPick}
      onPicked={state.reload}
      forMember={onClock && onClock.poolUserId !== s.viewerPoolUserId ? onClock : undefined}
    />
  );
  const board = <DraftBoard s={s} members={members} leagues={leagues} />;
  const commish = canManage ? <MsdCommishPanel s={s} onChanged={state.reload} /> : null;
  const mine = me ? <MemberPicks s={s} member={me} leagues={leagues} /> : <TLabel>You're watching this draft.</TLabel>;

  if (s.status === "setup") {
    return (
      <MsdShell>
        {header}
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.5 }}>
          <TPanel>
            <SectionTitle>Lobby · {s.members.length} joined</SectionTitle>
            {members.map((m) => (
              <Box key={m.poolUserId} sx={{ display: "flex", gap: 1.5, py: 0.6, borderBottom: `1px solid ${A.line}` }}>
                <Box sx={{ fontFamily: A.mono, color: A.textMute, width: 24 }}>{m.slot ?? "–"}</Box>
                <Box sx={{ flex: 1 }}>{m.displayName}</Box>
                {m.isCommissioner && <TLabel tone="amber">commish</TLabel>}
              </Box>
            ))}
            <Box sx={{ mt: 1.5 }}>
              <TLabel>
                {s.rounds} rounds · {formatClockMinutes(s.pickClockMinutes)} pick clock
                {s.quietStart && s.quietEnd ? ` · paused ${s.quietStart}–${s.quietEnd}` : " · no overnight pause"}
              </TLabel>
            </Box>
            {!canManage && <Box sx={{ mt: 1 }}><TLabel tone="dim">Waiting for the commissioner to start the draft.</TLabel></Box>}
          </TPanel>
          {commish}
        </Box>
      </MsdShell>
    );
  }

  if (isMobile) {
    return (
      <MsdShell wide>
        {header}
        <Box sx={{ position: "sticky", top: 52, zIndex: 5, background: A.bg, pb: 1, display: "flex", flexDirection: "column", gap: 1 }}>
          <CompactClock s={s} onClock={onClock} />
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", border: `1px solid ${A.lineBold}` }}>
            {(["clock", "available", "board", "mine"] as MobileTab[]).map((t) => (
              <Box
                key={t}
                onClick={() => setMobileTab(t)}
                sx={{
                  textAlign: "center",
                  py: 1,
                  fontFamily: A.mono,
                  fontSize: 11,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  background: mobileTab === t ? A.panel2 : A.panel,
                  color: mobileTab === t ? A.lime : A.textDim,
                  borderBottom: `2px solid ${mobileTab === t ? A.lime : "transparent"}`,
                }}
              >
                {t === "clock" ? "Clock" : t === "available" ? "Pick" : t === "board" ? "Board" : "Mine"}
              </Box>
            ))}
          </Box>
        </Box>
        <Box sx={{ pb: `${MOBILE_BOTTOM_NAV_HEIGHT + 16}px` }}>
          {mobileTab === "clock" && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {clockCard}
              {needs}
              {commish}
            </Box>
          )}
          {mobileTab === "available" && available}
          {mobileTab === "board" && board}
          {mobileTab === "mine" && mine}
        </Box>
      </MsdShell>
    );
  }

  return (
    <MsdShell wide>
      {header}
      <Box sx={{ display: "grid", gridTemplateColumns: "280px minmax(0,1fr) minmax(0,1.3fr)", gap: 1.5, alignItems: "start" }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, position: "sticky", top: 72 }}>
          {clockCard}
          {needs}
          {commish}
        </Box>
        {available}
        {board}
      </Box>
    </MsdShell>
  );
}

function CompactClock({ s, onClock }: { s: DraftState; onClock?: DraftMember }) {
  const mine = onClock && onClock.poolUserId === s.viewerPoolUserId;
  if (s.status === "paused") return <TPanel sx={{ py: 1 }}><TLabel tone="amber">Draft paused</TLabel></TPanel>;
  if (s.status !== "drafting") return null;
  return (
    <TPanel sx={{ py: 1, display: "flex", justifyContent: "space-between", alignItems: "center", borderColor: mine ? A.lime : A.line }}>
      <Box sx={{ minWidth: 0 }}>
        <TLabel tone={mine ? "lime" : "mute"}>{mine ? "You're up" : "On the clock"}</TLabel>
        <Box sx={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{onClock?.displayName}</Box>
      </Box>
      <CountdownClock endsAt={s.clockExpiresAt} serverNow={s.serverNow} size={20} />
    </TPanel>
  );
}

function ClockCard({ s, onClock, me }: { s: DraftState; onClock?: DraftMember; me?: DraftMember }) {
  const mine = !!onClock && onClock.poolUserId === me?.poolUserId;
  const memberCount = s.members.length;
  // How many picks until the viewer is up again.
  const untilMine = useMemo(() => {
    if (!me?.slot || s.status !== "drafting") return null;
    for (let p = s.currentPick; p <= s.totalPicks; p++) {
      const round = Math.floor((p - 1) / memberCount) + 1;
      const inRound = ((p - 1) % memberCount) + 1;
      const slot = round % 2 === 1 ? inRound : memberCount + 1 - inRound;
      if (slot === me.slot) return p - s.currentPick;
    }
    return null;
  }, [me?.slot, s.currentPick, s.totalPicks, s.status, memberCount]);

  return (
    <TPanel sx={{ borderColor: mine ? A.lime : A.line, boxShadow: mine ? `0 0 0 1px ${A.lime}` : "none" }}>
      {s.status === "drafting" && onClock ? (
        <>
          <TLabel tone={mine ? "lime" : "mute"}>{mine ? "You're on the clock" : "On the clock"}</TLabel>
          <Box sx={{ fontSize: dfs(18), fontWeight: 800, my: 0.5 }}>{onClock.displayName}</Box>
          <CountdownClock endsAt={s.clockExpiresAt} serverNow={s.serverNow} />
          <Box sx={{ mt: 0.5 }}>
            <TLabel>Pick {pickLabel(s.currentPick, memberCount)}</TLabel>
          </Box>
          {untilMine != null && untilMine > 0 && (
            <Box sx={{ mt: 1 }}>
              <TLabel tone="dim">You pick in {untilMine} {untilMine === 1 ? "pick" : "picks"}</TLabel>
            </Box>
          )}
        </>
      ) : s.status === "paused" ? (
        <>
          <TLabel tone="amber">Paused</TLabel>
          <Box sx={{ mt: 0.5, color: A.textDim, fontSize: dfs(13) }}>
            {onClock?.displayName} resumes with {formatClockMinutes(Math.ceil((s.pausedRemainingSec ?? 0) / 60))} left.
          </Box>
        </>
      ) : (
        <>
          <TLabel tone="lime">Draft complete</TLabel>
          <Box sx={{ mt: 0.5, color: A.textDim, fontSize: dfs(13) }}>Good luck this season.</Box>
        </>
      )}
    </TPanel>
  );
}

function NeedsCard({ s, member, leagues }: { s: DraftState; member: DraftMember; leagues: DraftLeague[] }) {
  const left = s.rounds - member.picksMade;
  const owed = leagues.filter((l) => (member.unfilled[l.sportLeagueId] ?? 0) > 0);
  const owedTotal = owed.reduce((n, l) => n + (member.unfilled[l.sportLeagueId] ?? 0), 0);
  return (
    <TPanel>
      <SectionTitle right={<TLabel>{left} picks left</TLabel>}>Your needs</SectionTitle>
      {owed.length === 0 ? (
        <TLabel tone="lime">All sports covered — every pick is flex.</TLabel>
      ) : (
        <>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {owed.map((l) => (
              <LeagueChip key={l.sportLeagueId} code={`${l.code}${(member.unfilled[l.sportLeagueId] ?? 0) > 1 ? ` ×${member.unfilled[l.sportLeagueId]}` : ""}`} />
            ))}
          </Box>
          <Box sx={{ mt: 1 }}>
            <TLabel tone={left - owedTotal <= 0 ? "amber" : "mute"}>
              {left - owedTotal <= 0 ? "No flex picks left — fill these" : `${left - owedTotal} flex`}
            </TLabel>
          </Box>
        </>
      )}
    </TPanel>
  );
}

function AvailableList({
  s,
  leagues,
  field,
  canPick,
  onPicked,
  forMember,
}: {
  s: DraftState;
  leagues: DraftLeague[];
  field: FieldCompetitor[];
  canPick: boolean;
  onPicked: () => void;
  forMember?: DraftMember;
}) {
  const [sport, setSport] = useState<number | "all">("all");
  const [q, setQ] = useState("");
  const [confirm, setConfirm] = useState<FieldCompetitor | null>(null);
  const act = useAction();
  const taken = useMemo(() => new Set(s.picks.map((p) => p.competitorId)), [s.picks]);
  const leagueById = useMemo(() => Object.fromEntries(leagues.map((l) => [l.sportLeagueId, l])), [leagues]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return field
      .filter((f) => !taken.has(f.competitorId))
      .filter((f) => sport === "all" || f.sportLeagueId === sport)
      .filter((f) => !needle || f.name.toLowerCase().includes(needle) || (f.abbrev ?? "").toLowerCase().includes(needle))
      .sort(compareByValue)
      .slice(0, sport === "all" && !needle ? 150 : 400);
  }, [field, taken, sport, q]);

  const reasonFor = (f: FieldCompetitor) => (s.status === "drafting" ? s.onClockLegality[f.sportLeagueId] ?? null : null);

  const doPick = async () => {
    if (!confirm) return;
    const ok = await act.run(() => MsdApi.pick(s.poolId, s.currentPick, confirm.competitorId));
    setConfirm(null);
    onPicked();
    if (ok === undefined) return;
  };

  return (
    <TPanel sx={{ p: { xs: 1.25, md: 1.5 } }}>
      <SectionTitle right={<TLabel>{rows.length} shown</TLabel>}>Available</SectionTitle>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mb: 1 }}>
        <SportFilter active={sport === "all"} onClick={() => setSport("all")} label="ALL" />
        {leagues.map((l) => (
          <SportFilter
            key={l.sportLeagueId}
            active={sport === l.sportLeagueId}
            onClick={() => setSport(l.sportLeagueId)}
            label={`${l.code} ${l.available}`}
            color={leagueColor(l.code)}
            blocked={s.status === "drafting" && !!s.onClockLegality[l.sportLeagueId]}
          />
        ))}
      </Box>
      <TInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search teams / golfers" style={{ width: "100%", marginBottom: 8 }} />
      <ErrorLine error={act.error} />
      <Box sx={{ maxHeight: { md: "calc(100vh - 300px)" }, overflowY: { md: "auto" } }}>
        {rows.map((f, i) => {
          const reason = reasonFor(f);
          const l = leagueById[f.sportLeagueId];
          const disabled = !canPick || !!reason;
          return (
            <Box
              key={f.competitorId}
              title={reason ?? undefined}
              onClick={disabled ? undefined : () => setConfirm(f)}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                py: 0.75,
                px: 0.5,
                borderBottom: `1px solid ${A.line}`,
                opacity: reason ? 0.4 : 1,
                cursor: disabled ? "default" : "pointer",
                "&:hover": disabled ? {} : { background: A.panel2 },
              }}
            >
              <Box sx={{ width: 28, fontFamily: A.mono, fontSize: 11, color: A.textMute, textAlign: "right" }}>{i + 1}</Box>
              <LeagueChip code={l?.code ?? "?"} sx={{ minWidth: 40, textAlign: "center" }} />
              <Logo src={f.logo} size={20} />
              <Box sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: dfs(13) }}>{f.name}</Box>
              {f.titleOdds ? (
                <Box
                  title={f.titleProb != null ? `${(f.titleProb * 100).toFixed(1)}% to win it all (vig removed)` : undefined}
                  sx={{ fontFamily: A.mono, fontSize: 11, color: A.textDim, minWidth: 48, textAlign: "right" }}
                >
                  {formatOdds(f.titleOdds)}
                </Box>
              ) : null}
              {reason ? (
                <TLabel size={9} sx={{ display: { xs: "none", md: "inline" }, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {reason}
                </TLabel>
              ) : (
                canPick && (
                  <TLabel tone="lime" size={9}>
                    Draft
                  </TLabel>
                )
              )}
            </Box>
          );
        })}
        {rows.length === 0 && (
          <Box sx={{ p: 1 }}>
            <TLabel>Nothing left here.</TLabel>
          </Box>
        )}
      </Box>

      <Dialog open={!!confirm} onClose={() => setConfirm(null)} PaperProps={{ sx: { background: A.panel, border: `1px solid ${A.lineBold}`, color: A.text, minWidth: 300 } }}>
        {confirm && (
          <Box sx={{ p: 2.5 }}>
            <TLabel>{forMember ? `Pick for ${forMember.displayName}` : "Confirm pick"} · {pickLabel(s.currentPick, s.members.length)}</TLabel>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, my: 2 }}>
              <Logo src={confirm.logo} size={40} />
              <Box>
                <Box sx={{ fontSize: dfs(18), fontWeight: 800 }}>{confirm.name}</Box>
                <LeagueChip code={leagueById[confirm.sportLeagueId]?.code ?? "?"} />
              </Box>
            </Box>
            <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
              <TActionButton variant="ghost" dense onClick={() => setConfirm(null)}>
                Cancel
              </TActionButton>
              <TActionButton dense disabled={act.busy} onClick={doPick}>
                {act.busy ? "Drafting…" : "Draft"}
              </TActionButton>
            </Box>
          </Box>
        )}
      </Dialog>
    </TPanel>
  );
}

function SportFilter({ active, onClick, label, color, blocked }: { active: boolean; onClick: () => void; label: string; color?: string; blocked?: boolean }) {
  return (
    <Box
      onClick={onClick}
      sx={{
        fontFamily: A.mono,
        fontSize: 10,
        fontWeight: 700,
        px: 0.75,
        py: 0.4,
        cursor: "pointer",
        border: `1px solid ${active ? color ?? A.lime : A.lineBold}`,
        background: active ? A.panel2 : "transparent",
        color: blocked ? A.textMute : color ?? A.text,
        textDecoration: blocked ? "line-through" : "none",
        borderRadius: "2px",
      }}
    >
      {label}
    </Box>
  );
}

function DraftBoard({ s, members, leagues }: { s: DraftState; members: DraftMember[]; leagues: DraftLeague[] }) {
  const isMobile = useIsMobile();
  const [view, setView] = useState<"member" | "sport">(isMobile ? "sport" : "member");
  const byPick = useMemo(() => Object.fromEntries(s.picks.map((p) => [p.overallPick, p])), [s.picks]);
  const names = useMemo(() => Object.fromEntries(s.members.map((m) => [m.poolUserId, m.displayName])), [s.members]);
  const leagueById = useMemo(() => Object.fromEntries(leagues.map((l) => [l.sportLeagueId, l])), [leagues]);
  const n = members.length;

  return (
    <TPanel sx={{ p: { xs: 1.25, md: 1.5 }, minWidth: 0 }}>
      <SectionTitle
        right={
          <Box sx={{ display: "flex", gap: 0.5 }}>
            <SportFilter active={view === "member"} onClick={() => setView("member")} label="BY MEMBER" />
            <SportFilter active={view === "sport"} onClick={() => setView("sport")} label="BY SPORT" />
          </Box>
        }
      >
        Board
      </SectionTitle>
      {view === "member" ? (
        <Box sx={{ overflowX: "auto" }}>
          <Box sx={{ display: "grid", gridTemplateColumns: `32px repeat(${n}, minmax(92px, 1fr))`, gap: "2px", minWidth: 32 + n * 94 }}>
            <Box />
            {members.map((m) => (
              <Box
                key={m.poolUserId}
                sx={{
                  fontSize: 11,
                  fontWeight: 700,
                  p: 0.5,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: m.poolUserId === s.viewerPoolUserId ? A.lime : A.text,
                  borderBottom: `2px solid ${m.poolUserId === s.onTheClockPoolUserId ? A.lime : A.line}`,
                }}
              >
                {m.displayName}
              </Box>
            ))}
            {Array.from({ length: s.rounds }, (_, r) => r + 1).map((round) => (
              <Box key={round} sx={{ display: "contents" }}>
                <Box sx={{ fontFamily: A.mono, fontSize: 10, color: A.textMute, pt: 0.75 }}>R{round}</Box>
                {members.map((m, col) => {
                  const slot = m.slot ?? col + 1;
                  const overall = (round - 1) * n + (round % 2 === 1 ? slot : n + 1 - slot);
                  const p = byPick[overall];
                  const l = p ? leagueById[p.sportLeagueId] : undefined;
                  const current = overall === s.currentPick && s.status === "drafting";
                  return (
                    <Box
                      key={m.poolUserId}
                      title={p ? `${p.competitorName}${p.isAutopick ? " (autopick)" : ""}` : pickLabel(overall, n)}
                      sx={{
                        minHeight: 38,
                        p: 0.5,
                        background: p ? A.panel2 : "transparent",
                        borderLeft: `3px solid ${l ? leagueColor(l.code) : "transparent"}`,
                        outline: current ? `1px solid ${A.lime}` : `1px solid ${A.line}`,
                        fontSize: 11,
                        overflow: "hidden",
                      }}
                    >
                      {p ? (
                        <>
                          <Box sx={{ fontFamily: A.mono, fontSize: 9, color: A.textMute }}>
                            {l?.code} {p.isAutopick ? "· AUTO" : ""}
                          </Box>
                          <Box sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 600 }}>{p.abbrev && p.competitorName.length > 14 ? p.abbrev : p.competitorName}</Box>
                        </>
                      ) : (
                        <Box sx={{ fontFamily: A.mono, fontSize: 9, color: current ? A.lime : A.textMute }}>{pickLabel(overall, n)}</Box>
                      )}
                    </Box>
                  );
                })}
              </Box>
            ))}
          </Box>
        </Box>
      ) : (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(3, 1fr)" }, gap: 1 }}>
          {leagues.map((l) => {
            const picks = s.picks.filter((p) => p.sportLeagueId === l.sportLeagueId);
            return (
              <Box key={l.sportLeagueId} sx={{ border: `1px solid ${A.line}`, borderTop: `2px solid ${leagueColor(l.code)}`, p: 1 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                  <LeagueChip code={l.code} />
                  <TLabel size={9}>
                    {picks.length} taken · {l.available} left
                  </TLabel>
                </Box>
                {picks.map((p) => (
                  <Box key={p.overallPick} sx={{ display: "flex", gap: 1, fontSize: 12, py: 0.25 }}>
                    <Box sx={{ fontFamily: A.mono, color: A.textMute, width: 34 }}>{pickLabel(p.overallPick, n)}</Box>
                    <Box sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.competitorName}</Box>
                    <Box sx={{ color: p.poolUserId === s.viewerPoolUserId ? A.lime : A.textDim, maxWidth: 80, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {names[p.poolUserId]}
                    </Box>
                  </Box>
                ))}
                {picks.length === 0 && <TLabel size={9}>None yet</TLabel>}
              </Box>
            );
          })}
        </Box>
      )}
    </TPanel>
  );
}

function MemberPicks({ s, member, leagues }: { s: DraftState; member: DraftMember; leagues: DraftLeague[] }) {
  const picks = s.picks.filter((p) => p.poolUserId === member.poolUserId);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <NeedsCard s={s} member={member} leagues={leagues} />
      <TPanel>
        <SectionTitle>Your picks</SectionTitle>
        {picks.map((p) => (
          <Box key={p.overallPick} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.6, borderBottom: `1px solid ${A.line}` }}>
            <Box sx={{ fontFamily: A.mono, fontSize: 11, color: A.textMute, width: 36 }}>{pickLabel(p.overallPick, s.members.length)}</Box>
            <LeagueChip code={leagues.find((l) => l.sportLeagueId === p.sportLeagueId)?.code ?? "?"} sx={{ minWidth: 40, textAlign: "center" }} />
            <Logo src={p.logo} size={20} />
            <Box sx={{ flex: 1 }}>{p.competitorName}</Box>
            {p.isAutopick && <TLabel size={9}>auto</TLabel>}
          </Box>
        ))}
        {picks.length === 0 && <TLabel>No picks yet.</TLabel>}
      </TPanel>
    </Box>
  );
}
