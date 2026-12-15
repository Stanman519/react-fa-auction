import { Box } from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import MsdApi from "../../../services/MultiSportDraftApiSvc";
import { Catalog, FieldCompetitor, OddsRefreshResult, SeasonDetail, SeasonStatus } from "../../../models/MultiSportDraftDTOs";
import { A, dfs } from "../../nonAuction/terminal/tokens";
import { TActionButton, TLabel, TPanel } from "../../nonAuction/terminal";
import { ErrorLine, LeagueChip, SectionTitle, TInput, TSelect, useAction, useLoad } from "./msdUi";
import { PoolCard } from "./MsdPoolsPage";
import { finishLabel, formatOdds, MSD_GAME_NAME, MSD_ROUTE, parseOdds, placeLabel, todayIso } from "./msdUtils";

/** Admin (premium) tools for the All-Sport Draft. Mounted in the admin page. */
export function MsdAdmin() {
  const [open, setOpen] = useState(false);
  return (
    <TPanel sx={{ my: 2, color: A.text, fontFamily: A.sans }}>
      <Box onClick={() => setOpen(!open)} sx={{ cursor: "pointer", display: "flex", justifyContent: "space-between" }}>
        <Box sx={{ fontWeight: 800, fontSize: dfs(16) }}>{MSD_GAME_NAME} admin</Box>
        <TLabel>{open ? "▾ hide" : "▸ show"}</TLabel>
      </Box>
      {open && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}>
          <PoolsAdmin />
          <OddsAdmin />
          <SeasonsAdmin />
          <TemplateAdmin />
        </Box>
      )}
    </TPanel>
  );
}

function PoolsAdmin() {
  const navigate = useNavigate();
  const pools = useLoad(() => MsdApi.allPools(), []);
  const act = useAction();
  const [name, setName] = useState("");
  const [year, setYear] = useState(new Date().getFullYear() + (new Date().getMonth() >= 2 ? 1 : 0));
  const [rounds, setRounds] = useState(14);
  const [joinAsCommish, setJoinAsCommish] = useState(true);
  const [created, setCreated] = useState<{ poolId: number; joinCode: string } | null>(null);

  const create = async () => {
    const r = await act.run(() => MsdApi.createPool({ name: name.trim(), year, rounds, joinAsCommissioner: joinAsCommish }));
    if (r) {
      setCreated(r);
      setName("");
      pools.reload();
    }
  };
  const link = created ? `${window.location.origin}${MSD_ROUTE}/join/${created.joinCode}` : "";

  return (
    <TPanel nested>
      <SectionTitle>Pools</SectionTitle>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
        <TInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Pool name" style={{ flex: 1, minWidth: 160 }} />
        <TInput type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} style={{ width: 80 }} title="Draft year (template)" />
        <TInput type="number" value={rounds} onChange={(e) => setRounds(Number(e.target.value))} style={{ width: 64 }} title="Rounds" />
        <TLabel>
          <input type="checkbox" checked={joinAsCommish} onChange={(e) => setJoinAsCommish(e.target.checked)} /> I'm in it
        </TLabel>
        <TActionButton dense disabled={!name.trim() || act.busy} onClick={create}>
          Create
        </TActionButton>
      </Box>
      <ErrorLine error={act.error} />
      {created && (
        <Box sx={{ mt: 1, p: 1, border: `1px solid ${A.lime}`, fontFamily: A.mono, fontSize: 12 }}>
          Created. Join link: <span style={{ color: A.lime, userSelect: "all" }}>{link}</span>{" "}
          <TActionButton dense variant="ghost" onClick={() => navigator.clipboard?.writeText(link)}>
            Copy
          </TActionButton>
        </Box>
      )}
      <ErrorLine error={pools.error} />
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1, mt: 1.5 }}>
        {(pools.data ?? []).map((p) => (
          <Box key={p.poolId}>
            <PoolCard p={p} onOpen={() => navigate(`${MSD_ROUTE}/${p.poolId}/draft`)} />
            {p.joinCode && <TLabel size={9}>join code {p.joinCode}</TLabel>}
          </Box>
        ))}
      </Box>
    </TPanel>
  );
}

function SeasonsAdmin() {
  const catalog = useLoad(() => MsdApi.catalog(), []);
  const [seasonId, setSeasonId] = useState<number | null>(null);
  const seasons = useMemo(
    () => [...(catalog.data?.seasons ?? [])].sort((a, b) => a.leagueCode.localeCompare(b.leagueCode) || b.label.localeCompare(a.label)),
    [catalog.data],
  );
  return (
    <TPanel nested>
      <SectionTitle right={<NewSeason catalog={catalog.data} onCreated={(id) => { catalog.reload(); setSeasonId(id); }} />}>
        Seasons & results
      </SectionTitle>
      <ErrorLine error={catalog.error} />
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
        {seasons.map((s) => (
          <Box
            key={s.id}
            onClick={() => setSeasonId(s.id)}
            sx={{
              cursor: "pointer",
              border: `1px solid ${seasonId === s.id ? A.lime : A.lineBold}`,
              px: 0.75,
              py: 0.5,
              display: "flex",
              gap: 0.75,
              alignItems: "center",
            }}
          >
            <LeagueChip code={s.leagueCode} />
            <span style={{ fontSize: 12 }}>{s.label}</span>
            <TLabel size={9} tone={s.status === "live" ? "lime" : "mute"}>
              {s.status} · {s.decided}/{s.fieldSize}
            </TLabel>
          </Box>
        ))}
      </Box>
      {seasonId && catalog.data && <SeasonEditor key={seasonId} seasonId={seasonId} catalog={catalog.data} onChanged={catalog.reload} />}
    </TPanel>
  );
}

function NewSeason({ catalog, onCreated }: { catalog?: Catalog; onCreated: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const [league, setLeague] = useState<number>(0);
  const [label, setLabel] = useState("");
  const act = useAction();
  if (!catalog) return null;
  if (!open)
    return (
      <TActionButton dense variant="ghost" onClick={() => setOpen(true)}>
        + Season
      </TActionButton>
    );
  return (
    <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
      <TSelect value={league} onChange={(e) => setLeague(Number(e.target.value))}>
        <option value={0}>League…</option>
        {catalog.leagues.map((l) => (
          <option key={l.id} value={l.id}>
            {l.code}
          </option>
        ))}
      </TSelect>
      <TInput value={label} onChange={(e) => setLabel(e.target.value)} placeholder="2027-28" style={{ width: 90 }} />
      <TActionButton
        dense
        disabled={!league || !label.trim() || act.busy}
        onClick={async () => {
          const golfTable = catalog.scoringTables.find((t) => t.kind === "subpoints")?.id;
          const isGolf = catalog.leagues.find((l) => l.id === league)?.scoringMethod === "aggregate-events";
          const r = await act.run(() => MsdApi.upsertSeason({ sportLeagueId: league, label: label.trim(), subPointTableId: isGolf ? golfTable : undefined }));
          if (r) {
            setOpen(false);
            onCreated(r.id);
          }
        }}
      >
        Add
      </TActionButton>
      {act.error && <TLabel tone="red">{act.error}</TLabel>}
    </Box>
  );
}

const statusOptions: SeasonStatus[] = ["upcoming", "live", "final"];

function SeasonEditor({ seasonId, catalog, onChanged }: { seasonId: number; catalog: Catalog; onChanged: () => void }) {
  const d = useLoad(() => MsdApi.season(seasonId), [seasonId]);
  const act = useAction();
  const [tab, setTab] = useState<"results" | "field" | "setup">("results");
  const reload = () => {
    d.reload();
    onChanged();
  };
  const run = async (fn: () => Promise<unknown>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    const r = await act.run(fn);
    if (r !== undefined) reload();
  };

  if (!d.data) return <Box sx={{ mt: 2 }}>{d.error ? <ErrorLine error={d.error} /> : <TLabel>Loading…</TLabel>}</Box>;
  const det = d.data;
  const s = det.season;
  const isGolf = s.scoringMethod === "aggregate-events";

  return (
    <Box sx={{ mt: 2, borderTop: `1px solid ${A.lineBold}`, pt: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1.5 }}>
        <LeagueChip code={s.leagueCode} />
        <Box sx={{ fontWeight: 800 }}>
          {s.leagueName} {s.label}
        </Box>
        <SeasonMeta det={det} run={run} />
        <TActionButton dense variant="ghost" disabled={act.busy} onClick={() => run(() => MsdApi.recompute(seasonId))}>
          Recompute
        </TActionButton>
      </Box>
      <ErrorLine error={act.error} />
      <Box sx={{ display: "flex", gap: 0.5, mb: 1.5 }}>
        {(["results", "field", "setup"] as const).map((t) => (
          <Box
            key={t}
            onClick={() => setTab(t)}
            sx={{
              cursor: "pointer",
              fontFamily: A.mono,
              fontSize: 11,
              px: 1,
              py: 0.5,
              textTransform: "uppercase",
              color: tab === t ? A.lime : A.textDim,
              borderBottom: `2px solid ${tab === t ? A.lime : "transparent"}`,
            }}
          >
            {t === "setup" ? (isGolf ? "Majors" : "Rounds") : t}
          </Box>
        ))}
      </Box>
      {tab === "results" && (isGolf ? <GolfResults det={det} run={run} busy={act.busy} /> : <BracketResults det={det} run={run} busy={act.busy} />)}
      {tab === "field" && <FieldEditor det={det} catalog={catalog} run={run} busy={act.busy} />}
      {tab === "setup" && (isGolf ? <EventsEditor det={det} run={run} busy={act.busy} /> : <RoundsEditor det={det} run={run} busy={act.busy} />)}
      {det.placements.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <TLabel>Computed placements</TLabel>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 0.5 }}>
            {[...det.placements]
              .sort((a, b) => a.placeFrom - b.placeFrom)
              .map((p) => (
                <Box key={p.competitorId} sx={{ fontSize: 12, border: `1px solid ${A.line}`, px: 0.75, py: 0.25 }}>
                  <span style={{ color: A.lime }}>{placeLabel(p.placeFrom, p.placeTo)}</span> {det.field.find((f) => f.competitorId === p.competitorId)?.name}
                </Box>
              ))}
          </Box>
        </Box>
      )}
    </Box>
  );
}

type Run = (fn: () => Promise<unknown>, confirmText?: string) => Promise<void>;

function SeasonMeta({ det, run }: { det: SeasonDetail; run: Run }) {
  const s = det.season;
  const [startsOn, setStarts] = useState(s.startsOn ?? "");
  const [endsOn, setEnds] = useState(s.endsOn ?? "");
  const [status, setStatus] = useState<SeasonStatus>(s.status);
  const dirty = startsOn !== (s.startsOn ?? "") || endsOn !== (s.endsOn ?? "") || status !== s.status;
  return (
    <Box sx={{ display: "flex", gap: 0.5, alignItems: "center", flexWrap: "wrap" }}>
      <TInput type="date" value={startsOn} onChange={(e) => setStarts(e.target.value)} />
      <TInput type="date" value={endsOn} onChange={(e) => setEnds(e.target.value)} />
      <TSelect value={status} onChange={(e) => setStatus(e.target.value as SeasonStatus)}>
        {statusOptions.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </TSelect>
      {dirty && (
        <TActionButton
          dense
          onClick={() =>
            run(
              () =>
                MsdApi.upsertSeason({
                  id: s.id,
                  sportLeagueId: s.sportLeagueId,
                  label: s.label,
                  startsOn: startsOn || null,
                  endsOn: endsOn || null,
                  status,
                  subPointTableId: s.subPointTableId,
                }),
              status === "final" && s.scoringMethod === "aggregate-events" ? "Mark golf final? Placements will be written and scored." : undefined,
            )
          }
        >
          Save
        </TActionButton>
      )}
    </Box>
  );
}

/** One row per team: pick how far they went. Writes immediately (idempotent upsert). */
function BracketResults({ det, run, busy }: { det: SeasonDetail; run: Run; busy: boolean }) {
  const [date, setDate] = useState(todayIso());
  const [q, setQ] = useState("");
  const [showAll, setShowAll] = useState(false);
  const elim = useMemo(() => Object.fromEntries(det.eliminations.map((e) => [e.competitorId, e])), [det.eliminations]);
  const rounds = [...det.rounds].sort((a, b) => a.roundOrder - b.roundOrder);
  // Trim to top-40 by rank only for big ranked fields (CBB/CFB); unranked or small fields show everyone.
  const trimmed = det.field.length > 40 && det.field.some((f) => f.defaultRank != null);
  const rows = det.field
    .filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()))
    .filter((f) => !trimmed || showAll || q || elim[f.competitorId] || (f.defaultRank ?? 999) <= 40)
    .sort((a, b) => (elim[b.competitorId] ? 1 : 0) - (elim[a.competitorId] ? 1 : 0) || (a.defaultRank ?? 999) - (b.defaultRank ?? 999) || a.name.localeCompare(b.name));

  const setResult = (competitorId: number, value: string) => {
    if (value === "") return run(() => MsdApi.deleteElimination(det.season.id, competitorId));
    const champion = value === "champ";
    return run(() => MsdApi.setElimination(det.season.id, competitorId, { isChampion: champion, roundId: champion ? null : Number(value), decidedOn: date }));
  };

  if (rounds.length === 0) return <TLabel tone="amber">Add scoring rounds first (Rounds tab).</TLabel>;
  return (
    <Box>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap", mb: 1 }}>
        <TLabel>Game date</TLabel>
        <TInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <TInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" style={{ flex: 1, minWidth: 120 }} />
        {trimmed && (
          <TLabel>
            <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> all {det.field.length}
          </TLabel>
        )}
      </Box>
      <TLabel size={9}>Only enter teams that lost in a scoring round (or won it all). Everyone else scores 0.</TLabel>
      {rows.map((f) => {
        const e = elim[f.competitorId];
        const value = e ? (e.isChampion ? "champ" : String(e.roundId)) : "";
        return (
          <Box key={f.competitorId} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.4, borderBottom: `1px solid ${A.line}` }}>
            <Box sx={{ flex: 1, fontSize: dfs(13), color: e ? A.text : A.textDim }}>{f.name}</Box>
            {e && <TLabel size={9}>{e.decidedOn}</TLabel>}
            <TSelect value={value} disabled={busy} onChange={(ev) => setResult(f.competitorId, ev.target.value)} style={{ width: 170, padding: "4px 6px" }}>
              <option value="">—</option>
              <option value="champ">Champion</option>
              {rounds.map((r) => (
                <option key={r.id} value={r.id}>
                  Lost {r.name} ({placeLabel(r.placeFrom, r.placeTo)})
                </option>
              ))}
            </TSelect>
          </Box>
        );
      })}
    </Box>
  );
}

/** Per major: finish positions (ties share a number; blank = missed cut / no finish). Saved as a replace-set. */
function GolfResults({ det, run, busy }: { det: SeasonDetail; run: Run; busy: boolean }) {
  const events = [...det.events].sort((a, b) => a.eventOrder - b.eventOrder);
  const [eventId, setEventId] = useState<number | null>(events[0]?.id ?? null);
  const [vals, setVals] = useState<Record<number, string>>({});
  const [q, setQ] = useState("");
  const [newGolfer, setNewGolfer] = useState("");
  useEffect(() => {
    if (!eventId) return;
    setVals(
      Object.fromEntries(det.eventResults.filter((r) => r.eventId === eventId && r.finishPos != null).map((r) => [r.competitorId, String(r.finishPos)])),
    );
  }, [eventId, det.eventResults]);
  if (events.length === 0) return <TLabel tone="amber">Add the majors first (Majors tab).</TLabel>;

  const counts: Record<string, number> = {};
  Object.values(vals).forEach((v) => v && (counts[v] = (counts[v] ?? 0) + 1));
  const rows = det.field
    .filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (Number(vals[a.competitorId]) || 999) - (Number(vals[b.competitorId]) || 999) || (a.defaultRank ?? 999) - (b.defaultRank ?? 999));
  const save = () =>
    run(() =>
      MsdApi.setEventResults(
        eventId!,
        Object.entries(vals)
          .filter(([, v]) => v && Number(v) > 0)
          .map(([id, v]) => ({ competitorId: Number(id), finishPos: Number(v) })),
      ),
    );

  return (
    <Box>
      <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mb: 1 }}>
        {events.map((e) => (
          <Box
            key={e.id}
            onClick={() => setEventId(e.id)}
            sx={{ cursor: "pointer", fontSize: 12, px: 1, py: 0.4, border: `1px solid ${eventId === e.id ? A.lime : A.lineBold}` }}
          >
            {e.name} <TLabel size={9}>{e.status}</TLabel>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: "flex", gap: 1, mb: 1 }}>
        <TInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter golfers" style={{ flex: 1 }} />
        <TActionButton dense disabled={busy} onClick={save}>
          Save finishes
        </TActionButton>
      </Box>
      <TLabel size={9}>
        Enter every top-16 finisher (+ ties), drafted or not: undrafted golfers still take season places. Tied golfers get the same number (e.g.
        three at 2 → 2, 2, 2, next is 5).
      </TLabel>
      <Box sx={{ display: "flex", gap: 1, my: 0.5 }}>
        <TInput value={newGolfer} onChange={(e) => setNewGolfer(e.target.value)} placeholder="Golfer not listed? Add to field" style={{ flex: 1 }} />
        <TActionButton
          dense
          variant="ghost"
          disabled={!newGolfer.trim() || busy}
          onClick={async () => {
            await run(() => MsdApi.upsertCompetitor({ sportLeagueId: det.season.sportLeagueId, name: newGolfer.trim(), addToSeasonId: det.season.id }));
            setQ(newGolfer.trim());
            setNewGolfer("");
          }}
        >
          Add
        </TActionButton>
      </Box>
      <Box sx={{ maxHeight: 480, overflowY: "auto", mt: 0.5 }}>
        {rows.map((f) => {
          const v = vals[f.competitorId] ?? "";
          return (
            <Box key={f.competitorId} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.3, borderBottom: `1px solid ${A.line}` }}>
              <Box sx={{ flex: 1, fontSize: 13, color: v ? A.text : A.textDim }}>{f.name}</Box>
              <TLabel size={9}>{v ? finishLabel(Number(v), (counts[v] ?? 0) > 1) : ""}</TLabel>
              <TInput
                type="number"
                min={1}
                value={v}
                onChange={(e) => setVals({ ...vals, [f.competitorId]: e.target.value })}
                style={{ width: 64, padding: "3px 6px" }}
              />
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

function FieldEditor({ det, catalog, run, busy }: { det: SeasonDetail; catalog: Catalog; run: Run; busy: boolean }) {
  const [ranks, setRanks] = useState<Record<number, string>>(() => Object.fromEntries(det.field.map((f) => [f.competitorId, f.defaultRank?.toString() ?? ""])));
  const [odds, setOdds] = useState<Record<number, string>>(() => Object.fromEntries(det.field.map((f) => [f.competitorId, formatOdds(f.titleOdds)])));
  const [name, setName] = useState("");
  const [abbrev, setAbbrev] = useState("");
  const [paste, setPaste] = useState("");
  const [copyFrom, setCopyFrom] = useState(0);
  const others = catalog.seasons.filter((s) => s.sportLeagueId === det.season.sportLeagueId && s.id !== det.season.id);
  const rankChanged = (f: FieldCompetitor) => (ranks[f.competitorId] ?? "") !== (f.defaultRank?.toString() ?? "");
  const oddsChanged = (f: FieldCompetitor) => (odds[f.competitorId] ?? "").trim() !== formatOdds(f.titleOdds);
  const changed = det.field.filter((f) => rankChanged(f) || oddsChanged(f));
  const badOdds = changed.filter((f) => oddsChanged(f) && (odds[f.competitorId] ?? "").trim() !== "" && parseOdds(odds[f.competitorId]) == null);

  // Paste one per line, best first → ranks 1..N. A trailing American price sets odds too: "Chiefs +450", "Alabama, +800", "Scheffler\t+400".
  const applyPaste = () => {
    const lines = paste.split(/\r?\n/).map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean);
    const nextRanks = { ...ranks };
    const nextOdds = { ...odds };
    const missing: string[] = [];
    lines.forEach((ln, i) => {
      const m = ln.match(/^(.*?)[\s,\t]+([+-]?\d{3,})\s*$/);
      const nm = (m ? m[1] : ln).trim().replace(/,$/, "");
      const lc = nm.toLowerCase();
      const hit = det.field.find((f) => f.name.toLowerCase() === lc || (f.abbrev ?? "").toLowerCase() === lc) ?? det.field.find((f) => f.name.toLowerCase().includes(lc));
      if (!hit) return missing.push(ln);
      nextRanks[hit.competitorId] = String(i + 1);
      if (m) nextOdds[hit.competitorId] = formatOdds(Number(m[2]));
    });
    setRanks(nextRanks);
    setOdds(nextOdds);
    if (missing.length) window.alert(`Not matched:\n${missing.join("\n")}`);
  };

  const save = () =>
    run(() =>
      MsdApi.setField(
        det.season.id,
        changed.map((f) => {
          const raw = (odds[f.competitorId] ?? "").trim();
          return {
            competitorId: f.competitorId,
            defaultRank: ranks[f.competitorId] ? Number(ranks[f.competitorId]) : null,
            // omitted = keep; 0 = clear
            titleOdds: oddsChanged(f) ? (raw === "" ? 0 : parseOdds(raw)) : undefined,
          };
        }),
      ),
    );

  return (
    <Box>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 1 }}>
        <TLabel>{det.field.length} in field</TLabel>
        {others.length > 0 && (
          <>
            <TSelect value={copyFrom} onChange={(e) => setCopyFrom(Number(e.target.value))}>
              <option value={0}>Copy field from…</option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </TSelect>
            <TActionButton dense variant="ghost" disabled={!copyFrom || busy} onClick={() => run(() => MsdApi.copyField(det.season.id, copyFrom))}>
              Copy
            </TActionButton>
          </>
        )}
      </Box>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1 }}>
        <TInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Add competitor name" style={{ flex: 1, minWidth: 140 }} />
        <TInput value={abbrev} onChange={(e) => setAbbrev(e.target.value)} placeholder="Abbr" style={{ width: 64 }} />
        <TActionButton
          dense
          disabled={!name.trim() || busy}
          onClick={async () => {
            await run(() =>
              MsdApi.upsertCompetitor({ sportLeagueId: det.season.sportLeagueId, name: name.trim(), abbrev: abbrev.trim() || undefined, addToSeasonId: det.season.id }),
            );
            setName("");
            setAbbrev("");
          }}
        >
          Add
        </TActionButton>
      </Box>
      <Box sx={{ mb: 1 }}>
        <TLabel>Autopick order — paste one name per line, best first. Add a price to set title odds: "Chiefs +450"</TLabel>
        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          rows={3}
          style={{ width: "100%", background: A.panel2, color: A.text, border: `1px solid ${A.lineBold}`, fontFamily: A.mono, fontSize: 12, marginTop: 4 }}
        />
        <Box sx={{ display: "flex", gap: 1 }}>
          <TActionButton dense variant="ghost" disabled={!paste.trim()} onClick={applyPaste}>
            Apply paste
          </TActionButton>
          <TActionButton dense disabled={changed.length === 0 || badOdds.length > 0 || busy} onClick={save}>
            Save {changed.length || ""} changes
          </TActionButton>
          {badOdds.length > 0 && <TLabel tone="amber">Bad odds: {badOdds.map((f) => f.name).join(", ")} (use +450 / -120)</TLabel>}
        </Box>
      </Box>
      <Box sx={{ maxHeight: 420, overflowY: "auto" }}>
        {[...det.field]
          .sort((a, b) => (Number(ranks[a.competitorId]) || 9999) - (Number(ranks[b.competitorId]) || 9999) || a.name.localeCompare(b.name))
          .map((f) => (
            <Box key={f.competitorId} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.3, borderBottom: `1px solid ${A.line}` }}>
              <TInput
                type="number"
                value={ranks[f.competitorId] ?? ""}
                onChange={(e) => setRanks({ ...ranks, [f.competitorId]: e.target.value })}
                style={{ width: 64, padding: "3px 6px" }}
              />
              <Box sx={{ flex: 1, fontSize: 13 }}>{f.name}</Box>
              <TLabel size={9}>{f.abbrev}</TLabel>
              <TInput
                value={odds[f.competitorId] ?? ""}
                onChange={(e) => setOdds({ ...odds, [f.competitorId]: e.target.value })}
                placeholder="odds"
                title={f.titleProb != null ? `${(f.titleProb * 100).toFixed(1)}% (vig removed)` : "American odds to win it all"}
                style={{ width: 72, padding: "3px 6px" }}
              />
              <Box
                onClick={() => run(() => MsdApi.setField(det.season.id, [{ competitorId: f.competitorId, remove: true }]), `Remove ${f.name} from this season's field?`)}
                sx={{ cursor: "pointer", color: A.textMute, fontSize: 11, "&:hover": { color: A.red } }}
              >
                ✕
              </Box>
            </Box>
          ))}
      </Box>
    </Box>
  );
}

function RoundsEditor({ det, run, busy }: { det: SeasonDetail; run: Run; busy: boolean }) {
  const blank = { code: "", name: "", roundOrder: det.rounds.length + 1, placeFrom: 0, placeTo: 0 };
  const [draft, setDraft] = useState(blank);
  const rounds = [...det.rounds].sort((a, b) => a.roundOrder - b.roundOrder);
  return (
    <Box>
      <TLabel size={9}>Round 1 = the final. Losers of a round occupy places from–to (final 2–2, semis 3–4, quarters 5–8). The champion is 1st.</TLabel>
      {rounds.map((r) => (
        <Box key={r.id} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.4, borderBottom: `1px solid ${A.line}` }}>
          <Box sx={{ width: 24, fontFamily: A.mono, color: A.textMute }}>{r.roundOrder}</Box>
          <Box sx={{ width: 60, fontFamily: A.mono }}>{r.code}</Box>
          <Box sx={{ flex: 1 }}>{r.name}</Box>
          <TLabel>{placeLabel(r.placeFrom, r.placeTo)}</TLabel>
          <Box
            onClick={() => run(() => MsdApi.deleteRound(det.season.id, r.id), `Delete round ${r.name}?`)}
            sx={{ cursor: "pointer", color: A.textMute, "&:hover": { color: A.red } }}
          >
            ✕
          </Box>
        </Box>
      ))}
      <Box sx={{ display: "flex", gap: 0.5, mt: 1, flexWrap: "wrap" }}>
        <TInput placeholder="Order" type="number" value={draft.roundOrder} onChange={(e) => setDraft({ ...draft, roundOrder: Number(e.target.value) })} style={{ width: 64 }} />
        <TInput placeholder="Code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} style={{ width: 70 }} />
        <TInput placeholder="Name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} style={{ flex: 1, minWidth: 120 }} />
        <TInput placeholder="From" type="number" value={draft.placeFrom || ""} onChange={(e) => setDraft({ ...draft, placeFrom: Number(e.target.value) })} style={{ width: 60 }} />
        <TInput placeholder="To" type="number" value={draft.placeTo || ""} onChange={(e) => setDraft({ ...draft, placeTo: Number(e.target.value) })} style={{ width: 60 }} />
        <TActionButton
          dense
          disabled={busy || !draft.code || !draft.name || !draft.placeFrom || draft.placeTo < draft.placeFrom}
          onClick={async () => {
            await run(() => MsdApi.upsertRound(det.season.id, draft));
            setDraft({ ...blank, roundOrder: draft.roundOrder + 1 });
          }}
        >
          Add round
        </TActionButton>
      </Box>
    </Box>
  );
}

function EventsEditor({ det, run, busy }: { det: SeasonDetail; run: Run; busy: boolean }) {
  const events = [...det.events].sort((a, b) => a.eventOrder - b.eventOrder);
  const [name, setName] = useState("");
  const [startsOn, setStarts] = useState("");
  return (
    <Box>
      {events.map((e) => (
        <Box key={e.id} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.4, borderBottom: `1px solid ${A.line}`, flexWrap: "wrap" }}>
          <Box sx={{ width: 24, fontFamily: A.mono, color: A.textMute }}>{e.eventOrder}</Box>
          <Box sx={{ flex: 1 }}>{e.name}</Box>
          <TLabel>{e.startsOn}</TLabel>
          <TSelect
            value={e.status}
            disabled={busy}
            onChange={(ev) => run(() => MsdApi.upsertEvent(det.season.id, { ...e, status: ev.target.value }))}
            style={{ padding: "3px 6px" }}
          >
            {statusOptions.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </TSelect>
          <Box
            onClick={() => run(() => MsdApi.deleteEvent(det.season.id, e.id), `Delete ${e.name} and its results?`)}
            sx={{ cursor: "pointer", color: A.textMute, "&:hover": { color: A.red } }}
          >
            ✕
          </Box>
        </Box>
      ))}
      <Box sx={{ display: "flex", gap: 0.5, mt: 1 }}>
        <TInput placeholder="Event name" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1 }} />
        <TInput type="date" value={startsOn} onChange={(e) => setStarts(e.target.value)} />
        <TActionButton
          dense
          disabled={!name.trim() || busy}
          onClick={async () => {
            await run(() => MsdApi.upsertEvent(det.season.id, { name: name.trim(), eventOrder: events.length + 1, startsOn: startsOn || null }));
            setName("");
            setStarts("");
          }}
        >
          Add
        </TActionButton>
      </Box>
    </Box>
  );
}

/** One button: pull title odds for every sport in the year's template. Autopick + the draft room's odds column use them. */
function OddsAdmin() {
  const [year, setYear] = useState(new Date().getFullYear() + (new Date().getMonth() >= 2 ? 1 : 0));
  const [overwrite, setOverwrite] = useState(false);
  const [res, setRes] = useState<OddsRefreshResult | null>(null);
  const act = useAction();
  const refresh = async () => {
    const r = await act.run(() => MsdApi.refreshOdds(year, overwrite));
    if (r) setRes(r);
  };
  const sourceLabel = (s: string | null) => (s == null ? "—" : s === "espn" ? "ESPN" : s.startsWith("the-odds-api") ? "ODDS API" : s.toUpperCase());

  return (
    <TPanel nested>
      <SectionTitle
        right={
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <TInput type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} style={{ width: 80 }} title="Template year" />
            <TActionButton dense disabled={act.busy} onClick={refresh}>
              {act.busy ? "Refreshing…" : "Refresh odds"}
            </TActionButton>
          </Box>
        }
      >
        Title odds
      </SectionTitle>
      <TLabel size={10}>
        <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} /> overwrite odds typed by hand
      </TLabel>
      <ErrorLine error={act.error} />
      {res && (
        <Box sx={{ mt: 1, fontFamily: A.mono, fontSize: dfs(12) }}>
          {res.leagues.map((l) => (
            <Box key={l.code} sx={{ py: 0.6, borderBottom: `1px solid ${A.line}` }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                <LeagueChip code={l.code} sx={{ minWidth: 44, textAlign: "center" }} />
                <Box sx={{ minWidth: 70, color: l.source ? A.lime : A.textDim }}>{sourceLabel(l.source)}</Box>
                {l.source ? (
                  <Box sx={{ color: A.text }}>
                    {l.updated}/{l.fieldSize} priced
                    {l.cleared > 0 && <span style={{ color: A.textDim }}> · {l.cleared} cleared</span>}
                    {l.keptManual > 0 && <span style={{ color: A.textDim }}> · {l.keptManual} manual kept</span>}
                  </Box>
                ) : (
                  <Box sx={{ color: A.textDim }}>{l.note}</Box>
                )}
              </Box>
              {l.unmatched.length > 0 && (
                <Box sx={{ color: A.textDim, fontSize: dfs(10), mt: 0.3, pl: 0.5 }} title="Priced by the feed but not found in this season's field">
                  not in field: {l.unmatched.join(", ")}
                </Box>
              )}
            </Box>
          ))}
          <Box sx={{ mt: 1, color: A.textDim, fontSize: dfs(10) }}>
            {res.oddsApiConfigured
              ? `Odds API credits left: ${res.oddsApiCreditsRemaining ?? "?"} / 500 a month`
              : "Odds API key not set (OddsApi__ApiKey). ESPN-only."}{" "}
            · {new Date(res.refreshedAt).toLocaleString()}
          </Box>
        </Box>
      )}
    </TPanel>
  );
}

function TemplateAdmin() {
  const catalog = useLoad(() => MsdApi.catalog(), []);
  const [year, setYear] = useState(new Date().getFullYear() + 1);
  const tpl = useLoad(() => MsdApi.template(year), [year]);
  const act = useAction();
  const [rows, setRows] = useState<Record<number, { seasonId: number; minPicks: number; on: boolean }>>({});
  useEffect(() => {
    if (!catalog.data || !tpl.data) return;
    setRows(
      Object.fromEntries(
        catalog.data.leagues.map((l) => {
          const t = tpl.data!.find((x) => x.sportLeagueId === l.id);
          return [l.id, { seasonId: t?.seasonId ?? 0, minPicks: t?.minPicks ?? 1, on: !!t }];
        }),
      ),
    );
  }, [catalog.data, tpl.data]);
  if (!catalog.data) return null;

  const save = () =>
    act.run(async () => {
      await MsdApi.setTemplate(
        year,
        Object.entries(rows)
          .filter(([, r]) => r.seasonId || !r.on)
          .map(([id, r]) => ({ sportLeagueId: Number(id), seasonId: r.seasonId, minPicks: r.minPicks, remove: !r.on })),
      );
      tpl.reload();
      return true;
    });

  return (
    <TPanel nested>
      <SectionTitle
        right={
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <TInput type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} style={{ width: 80 }} />
            <TActionButton dense disabled={act.busy} onClick={save}>
              Save
            </TActionButton>
          </Box>
        }
      >
        New-pool template (which season counts for each sport)
      </SectionTitle>
      <ErrorLine error={act.error || tpl.error} />
      {catalog.data.leagues.map((l) => {
        const r = rows[l.id] ?? { seasonId: 0, minPicks: 1, on: false };
        const seasons = catalog.data!.seasons.filter((s) => s.sportLeagueId === l.id);
        return (
          <Box key={l.id} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.4, borderBottom: `1px solid ${A.line}` }}>
            <input type="checkbox" checked={r.on} onChange={(e) => setRows({ ...rows, [l.id]: { ...r, on: e.target.checked } })} />
            <LeagueChip code={l.code} sx={{ minWidth: 44, textAlign: "center" }} />
            <TSelect value={r.seasonId} onChange={(e) => setRows({ ...rows, [l.id]: { ...r, seasonId: Number(e.target.value), on: true } })} style={{ flex: 1 }}>
              <option value={0}>—</option>
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({s.status})
                </option>
              ))}
            </TSelect>
            <TLabel>min</TLabel>
            <TInput type="number" min={0} value={r.minPicks} onChange={(e) => setRows({ ...rows, [l.id]: { ...r, minPicks: Number(e.target.value) } })} style={{ width: 56 }} />
          </Box>
        );
      })}
    </TPanel>
  );
}
