import { Box } from "@mui/material";
import { useEffect, useState } from "react";
import MsdApi from "../../../services/MultiSportDraftApiSvc";
import { DraftMember, DraftState, OwnerSearchResult } from "../../../models/MultiSportDraftDTOs";
import { A, dfs } from "../../nonAuction/terminal/tokens";
import { TActionButton, TLabel, TPanel } from "../../nonAuction/terminal";
import { ErrorLine, LeagueChip, SectionTitle, TInput, useAction } from "./msdUi";
import { formatClockMinutes } from "./msdUtils";

const CLOCK_OPTIONS = [60, 120, 240, 480, 720, 1440];

/** Commissioner / admin tools. Setup: order, settings, members, start. Live: pause/resume/undo, replace member. */
export function MsdCommishPanel({ s, onChanged }: { s: DraftState; onChanged: () => void }) {
  const act = useAction();
  const run = async (fn: () => Promise<unknown>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    const r = await act.run(fn);
    if (r !== undefined) onChanged();
  };
  const setup = s.status === "setup";
  const members = [...s.members].sort((a, b) => (a.slot ?? 99) - (b.slot ?? 99));
  const orderSet = members.length > 0 && members.every((m, i) => m.slot === i + 1);

  return (
    <TPanel sx={{ borderColor: A.amber }}>
      <SectionTitle>Commissioner</SectionTitle>
      <ErrorLine error={act.error} />

      {setup ? (
        <>
          <OrderEditor s={s} members={members} busy={act.busy} run={run} />
          <SettingsEditor s={s} busy={act.busy} run={run} />
          <Box sx={{ mt: 2 }}>
            <TActionButton
              fullWidth
              disabled={act.busy || !orderSet || members.length < 2}
              onClick={() => run(() => MsdApi.start(s.poolId), `Start the draft? Settings lock and ${members.find((m) => m.slot === 1)?.displayName ?? "pick 1"} goes on the clock.`)}
            >
              Start draft
            </TActionButton>
            {!orderSet && (
              <Box sx={{ mt: 0.5 }}>
                <TLabel tone="amber">Set the draft order first.</TLabel>
              </Box>
            )}
          </Box>
        </>
      ) : (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {s.status === "drafting" && (
            <TActionButton dense variant="amber" disabled={act.busy} onClick={() => run(() => MsdApi.pause(s.poolId))}>
              Pause
            </TActionButton>
          )}
          {s.status === "paused" && (
            <TActionButton dense disabled={act.busy} onClick={() => run(() => MsdApi.resume(s.poolId))}>
              Resume
            </TActionButton>
          )}
          {(s.status === "drafting" || s.status === "paused" || s.status === "drafted") && s.picks.length > 0 && (
            <TActionButton
              dense
              variant="red"
              disabled={act.busy}
              onClick={() => {
                const last = [...s.picks].sort((a, b) => b.overallPick - a.overallPick)[0];
                return run(() => MsdApi.undo(s.poolId), `Undo pick ${last.overallPick} (${last.competitorName})? That member goes back on a fresh clock.`);
              }}
            >
              Undo last pick
            </TActionButton>
          )}
          {s.status === "drafting" && (
            <Box sx={{ width: "100%" }}>
              <TLabel tone="dim">To pick for whoever's on the clock, use the Available list.</TLabel>
            </Box>
          )}
        </Box>
      )}

      <MembersEditor s={s} members={members} busy={act.busy} run={run} />
    </TPanel>
  );
}

type Run = (fn: () => Promise<unknown>, confirmText?: string) => Promise<void>;

function OrderEditor({ s, members, busy, run }: { s: DraftState; members: DraftMember[]; busy: boolean; run: Run }) {
  const [order, setOrder] = useState<number[]>(members.map((m) => m.poolUserId));
  useEffect(() => setOrder(members.map((m) => m.poolUserId)), [s.members]);
  const byId = Object.fromEntries(members.map((m) => [m.poolUserId, m]));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
  };
  const dirty = order.some((id, i) => byId[id]?.slot !== i + 1);
  return (
    <Box sx={{ mb: 2 }}>
      <SectionTitle
        right={
          <TActionButton dense variant="ghost" disabled={busy} onClick={() => run(() => MsdApi.setOrder(s.poolId, { random: true }))}>
            Randomize
          </TActionButton>
        }
      >
        Draft order
      </SectionTitle>
      {order.map((id, i) => (
        <Box key={id} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.4, borderBottom: `1px solid ${A.line}` }}>
          <Box sx={{ fontFamily: A.mono, width: 22, color: A.textMute }}>{i + 1}</Box>
          <Box sx={{ flex: 1, fontSize: dfs(13) }}>{byId[id]?.displayName}</Box>
          <ArrowBtn label="▲" disabled={i === 0} onClick={() => move(i, -1)} />
          <ArrowBtn label="▼" disabled={i === order.length - 1} onClick={() => move(i, 1)} />
        </Box>
      ))}
      {dirty && (
        <Box sx={{ mt: 1 }}>
          <TActionButton dense disabled={busy} onClick={() => run(() => MsdApi.setOrder(s.poolId, { random: false, poolUserIds: order }))}>
            Save order
          </TActionButton>
        </Box>
      )}
    </Box>
  );
}

function ArrowBtn({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <Box
      onClick={disabled ? undefined : onClick}
      sx={{ px: 0.75, cursor: disabled ? "default" : "pointer", color: disabled ? A.textMute : A.textDim, fontSize: 11, "&:hover": disabled ? {} : { color: A.lime } }}
    >
      {label}
    </Box>
  );
}

function SettingsEditor({ s, busy, run }: { s: DraftState; busy: boolean; run: Run }) {
  const [rounds, setRounds] = useState(s.rounds);
  const [clock, setClock] = useState(s.pickClockMinutes);
  const [quiet, setQuiet] = useState(!!(s.quietStart && s.quietEnd));
  const [qs, setQs] = useState(s.quietStart ?? "00:00");
  const [qe, setQe] = useState(s.quietEnd ?? "08:00");
  const [bot, setBot] = useState("");
  const [mins, setMins] = useState<Record<number, number>>(Object.fromEntries(s.leagues.map((l) => [l.sportLeagueId, l.minPicks])));
  const minTotal = Object.values(mins).reduce((a, b) => a + b, 0);

  const save = () =>
    run(() =>
      MsdApi.settings(s.poolId, {
        rounds,
        pickClockMinutes: clock,
        quietStart: quiet ? qs : "",
        quietEnd: quiet ? qe : "",
        ...(bot.trim() ? { groupMeBotId: bot.trim() } : {}),
        leagues: s.leagues.map((l) => ({ sportLeagueId: l.sportLeagueId, seasonId: l.seasonId, minPicks: mins[l.sportLeagueId] ?? l.minPicks })),
      }),
    );

  const row = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, py: 0.5 } as const;
  return (
    <Box sx={{ mb: 1 }}>
      <SectionTitle>Settings</SectionTitle>
      <Box sx={row}>
        <TLabel>Rounds</TLabel>
        <TInput type="number" min={minTotal} max={40} value={rounds} onChange={(e) => setRounds(Number(e.target.value))} style={{ width: 80 }} />
      </Box>
      <Box sx={row}>
        <TLabel>Pick clock</TLabel>
        <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", justifyContent: "flex-end" }}>
          {CLOCK_OPTIONS.map((m) => (
            <Box
              key={m}
              onClick={() => setClock(m)}
              sx={{
                fontFamily: A.mono,
                fontSize: 11,
                px: 0.75,
                py: 0.25,
                cursor: "pointer",
                border: `1px solid ${clock === m ? A.lime : A.lineBold}`,
                color: clock === m ? A.lime : A.textDim,
              }}
            >
              {formatClockMinutes(m)}
            </Box>
          ))}
        </Box>
      </Box>
      <Box sx={row}>
        <TLabel>
          <input type="checkbox" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} style={{ marginRight: 6 }} />
          Overnight pause ({s.timeZone.split("/").pop()?.replace("_", " ")})
        </TLabel>
        {quiet && (
          <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
            <TInput type="time" value={qs} onChange={(e) => setQs(e.target.value)} />
            <TLabel>to</TLabel>
            <TInput type="time" value={qe} onChange={(e) => setQe(e.target.value)} />
          </Box>
        )}
      </Box>
      <Box sx={row}>
        <TLabel>GroupMe bot id</TLabel>
        <TInput value={bot} onChange={(e) => setBot(e.target.value)} placeholder="(unchanged)" style={{ width: 160 }} />
      </Box>
      <Box sx={{ mt: 1 }}>
        <TLabel>Minimum picks per sport · total {minTotal} of {rounds}</TLabel>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 0.75, mt: 0.75 }}>
          {[...s.leagues]
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((l) => (
              <Box key={l.sportLeagueId} sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <LeagueChip code={l.code} sx={{ minWidth: 40, textAlign: "center" }} />
                <TInput
                  type="number"
                  min={0}
                  max={5}
                  value={mins[l.sportLeagueId] ?? 0}
                  onChange={(e) => setMins({ ...mins, [l.sportLeagueId]: Math.max(0, Number(e.target.value)) })}
                  style={{ width: 48, padding: "4px 6px" }}
                />
              </Box>
            ))}
        </Box>
      </Box>
      <Box sx={{ mt: 1.25 }}>
        <TActionButton dense disabled={busy || minTotal > rounds} onClick={save}>
          Save settings
        </TActionButton>
      </Box>
    </Box>
  );
}

function MembersEditor({ s, members, busy, run }: { s: DraftState; members: DraftMember[]; busy: boolean; run: Run }) {
  const [open, setOpen] = useState(false);
  const [replacing, setReplacing] = useState<DraftMember | null>(null);
  return (
    <Box sx={{ mt: 2 }}>
      <Box onClick={() => setOpen(!open)} sx={{ cursor: "pointer" }}>
        <TLabel tone="dim">{open ? "▾" : "▸"} Members</TLabel>
      </Box>
      {open &&
        members.map((m) => (
          <Box key={m.poolUserId} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5, borderBottom: `1px solid ${A.line}`, flexWrap: "wrap" }}>
            <Box sx={{ flex: 1, minWidth: 100, fontSize: dfs(13) }}>{m.displayName}</Box>
            <MiniBtn
              label={m.isCommissioner ? "commish ✓" : "commish"}
              color={m.isCommissioner ? A.amber : undefined}
              onClick={() => run(() => MsdApi.setCommissioner(s.poolId, m.poolUserId, !m.isCommissioner))}
              disabled={busy}
            />
            <MiniBtn label="replace" onClick={() => setReplacing(m)} disabled={busy} />
            {s.status === "setup" && (
              <MiniBtn
                label="remove"
                color={A.red}
                disabled={busy}
                onClick={() => run(() => MsdApi.removeMember(s.poolId, m.poolUserId), `Remove ${m.displayName} from the pool?`)}
              />
            )}
          </Box>
        ))}
      {replacing && (
        <ReplaceMember
          member={replacing}
          onCancel={() => setReplacing(null)}
          onPick={async (o) => {
            await run(() => MsdApi.replaceMember(s.poolId, replacing.poolUserId, o.ownerId), `Give ${replacing.displayName}'s spot (and picks) to ${o.displayName}?`);
            setReplacing(null);
          }}
        />
      )}
    </Box>
  );
}

function MiniBtn({ label, onClick, disabled, color }: { label: string; onClick: () => void; disabled?: boolean; color?: string }) {
  return (
    <Box
      onClick={disabled ? undefined : onClick}
      sx={{
        fontFamily: A.mono,
        fontSize: 10,
        px: 0.75,
        py: 0.25,
        border: `1px solid ${color ?? A.lineBold}`,
        color: color ?? A.textDim,
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {label}
    </Box>
  );
}

function ReplaceMember({ member, onCancel, onPick }: { member: DraftMember; onCancel: () => void; onPick: (o: OwnerSearchResult) => void }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<OwnerSearchResult[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) return setRows([]);
    const t = setTimeout(() => MsdApi.searchOwners(q.trim()).then(setRows).catch(() => setRows([])), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <Box sx={{ mt: 1, p: 1, border: `1px solid ${A.lineBold}` }}>
      <TLabel>Replace {member.displayName} with…</TLabel>
      <TInput autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search FanPools users" style={{ width: "100%", marginTop: 6 }} />
      {rows.map((o) => (
        <Box key={o.ownerId} onClick={() => onPick(o)} sx={{ py: 0.5, cursor: "pointer", "&:hover": { color: A.lime } }}>
          {o.displayName}
        </Box>
      ))}
      <Box sx={{ mt: 0.5 }}>
        <MiniBtn label="cancel" onClick={onCancel} />
      </Box>
    </Box>
  );
}
