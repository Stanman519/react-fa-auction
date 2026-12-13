import { Box } from "@mui/material";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import MsdApi from "../../../services/MultiSportDraftApiSvc";
import { A, dfs } from "../../nonAuction/terminal/tokens";
import { TActionButton, TLabel, TPanel } from "../../nonAuction/terminal";
import { CountdownClock, ErrorLine, MsdShell, SectionTitle, TInput, useAction, useLoad } from "./msdUi";
import { MSD_GAME_NAME, MSD_ROUTE } from "./msdUtils";
import { PoolSummary } from "../../../models/MultiSportDraftDTOs";

const statusText: Record<string, string> = {
  setup: "SETTING UP",
  drafting: "DRAFTING",
  paused: "PAUSED",
  drafted: "IN SEASON",
  final: "FINAL",
};

export function PoolCard({ p, onOpen }: { p: PoolSummary; onOpen: () => void }) {
  return (
    <TPanel
      onClick={onOpen}
      sx={{
        cursor: "pointer",
        borderColor: p.myTurn ? A.lime : A.line,
        "&:hover": { background: A.panel2 },
        display: "flex",
        flexDirection: "column",
        gap: 1,
      }}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
        <Box sx={{ fontWeight: 700, fontSize: dfs(16) }}>{p.name}</Box>
        <TLabel tone={p.status === "drafting" ? "lime" : p.status === "paused" ? "amber" : "dim"}>{statusText[p.status] ?? p.status}</TLabel>
      </Box>
      <Box sx={{ display: "flex", gap: 2, color: A.textDim, fontFamily: A.mono, fontSize: dfs(12) }}>
        <span>{p.year}</span>
        <span>{p.memberCount} members</span>
        {p.isCommissioner && <span style={{ color: A.amber }}>COMMISH</span>}
      </Box>
      {p.myTurn && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <TLabel tone="lime">You're on the clock</TLabel>
          <CountdownClock endsAt={p.clockExpiresAt} size={14} />
        </Box>
      )}
    </TPanel>
  );
}

/** /msd — my pools + join by code. */
export function MsdPoolsPage() {
  const navigate = useNavigate();
  const { data: pools, error, loading } = useLoad(() => MsdApi.myPools(), []);
  const [code, setCode] = useState("");
  const join = useAction();

  const doJoin = async () => {
    const r = await join.run(() => MsdApi.join(code));
    if (r) navigate(`${MSD_ROUTE}/${r.poolId}`);
  };

  return (
    <MsdShell>
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 1, mb: 2 }}>
        <Box sx={{ fontSize: dfs(22), fontWeight: 800 }}>{MSD_GAME_NAME}</Box>
        <TLabel>Draft teams across 10 sports. Score when they win.</TLabel>
      </Box>
      <ErrorLine error={error} />
      {loading && !pools ? (
        <TLabel>Loading…</TLabel>
      ) : (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.5, mb: 3 }}>
          {(pools ?? []).map((p) => (
            <PoolCard key={p.poolId} p={p} onOpen={() => navigate(`${MSD_ROUTE}/${p.poolId}`)} />
          ))}
          {pools?.length === 0 && <TLabel>You're not in a pool yet. Ask your commissioner for a join code.</TLabel>}
        </Box>
      )}
      <TPanel>
        <SectionTitle>Join a pool</SectionTitle>
        <Box sx={{ display: "flex", gap: 1 }}>
          <TInput
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && code.trim() && doJoin()}
            placeholder="JOIN CODE"
            style={{ flex: 1, textTransform: "uppercase" }}
          />
          <TActionButton dense disabled={!code.trim() || join.busy} onClick={doJoin}>
            Join
          </TActionButton>
        </Box>
        <ErrorLine error={join.error} />
      </TPanel>
    </MsdShell>
  );
}

/** /msd/join/:code — joins and forwards to the pool. Works for brand-new (non-MFL) users after login. */
export function MsdJoinPage() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    MsdApi.join(code)
      .then((r) => !cancelled && navigate(`${MSD_ROUTE}/${r.poolId}`, { replace: true }))
      .catch((e) => !cancelled && setError(e?.message || "Could not join."));
    return () => {
      cancelled = true;
    };
  }, [code, navigate]);
  return (
    <MsdShell>
      <TPanel sx={{ maxWidth: 480, mx: "auto", mt: 4, textAlign: "center" }}>
        <SectionTitle>Joining pool {code.toUpperCase()}</SectionTitle>
        {error ? (
          <>
            <ErrorLine error={error} />
            <TActionButton variant="ghost" onClick={() => navigate(MSD_ROUTE)}>
              My pools
            </TActionButton>
          </>
        ) : (
          <TLabel>One sec…</TLabel>
        )}
      </TPanel>
    </MsdShell>
  );
}
