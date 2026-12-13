import { Box, BoxProps } from "@mui/material";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { A, dfs } from "../../nonAuction/terminal/tokens";
import { TLabel } from "../../nonAuction/terminal";
import { MenuBar } from "../../menuBar";
import { formatCountdown, leagueColor } from "./msdUtils";

/** Page shell: terminal background, menu bar, centered max-width column. */
export function MsdShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <Box sx={{ minHeight: "100vh", background: A.bg, color: A.text, fontFamily: A.sans }}>
      <MenuBar />
      <Box sx={{ maxWidth: wide ? 1600 : 1100, mx: "auto", px: { xs: 1.5, md: 3 }, py: { xs: 1.5, md: 3 } }}>{children}</Box>
    </Box>
  );
}

/** Live countdown to an ISO end time. Corrects for client clock skew via serverNow. */
export function CountdownClock({
  endsAt,
  serverNow,
  size = 28,
  urgentUnderMs = 3600_000,
}: {
  endsAt?: string | null;
  serverNow?: string;
  size?: number;
  urgentUnderMs?: number;
}) {
  const skew = useRef(0);
  useEffect(() => {
    if (serverNow) skew.current = Date.parse(serverNow) - Date.now();
  }, [serverNow]);
  const calc = useCallback(() => (endsAt ? Date.parse(endsAt) - (Date.now() + skew.current) : 0), [endsAt]);
  const [ms, setMs] = useState(calc);
  useEffect(() => {
    setMs(calc());
    const id = setInterval(() => setMs(calc()), 1000);
    return () => clearInterval(id);
  }, [calc]);
  if (!endsAt) return null;
  const urgent = ms < urgentUnderMs;
  return (
    <Box
      component="span"
      sx={{
        fontFamily: A.mono,
        fontSize: size,
        fontWeight: 700,
        fontVariantNumeric: "tabular-nums",
        color: ms <= 0 ? A.textMute : urgent ? A.red : A.lime,
      }}
    >
      {ms <= 0 ? "AUTOPICKING…" : formatCountdown(ms)}
    </Box>
  );
}

export function LeagueChip({ code, dim, sx }: { code: string; dim?: boolean; sx?: BoxProps["sx"] }) {
  const c = leagueColor(code);
  return (
    <Box
      component="span"
      sx={{
        fontFamily: A.mono,
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: "0.06em",
        px: "5px",
        py: "1px",
        borderRadius: "2px",
        border: `1px solid ${c}`,
        color: dim ? A.textMute : c,
        opacity: dim ? 0.6 : 1,
        whiteSpace: "nowrap",
        ...sx,
      }}
    >
      {code}
    </Box>
  );
}

export function Logo({ src, size = 22 }: { src?: string | null; size?: number }) {
  if (!src) return <Box sx={{ width: size, height: size, flexShrink: 0 }} />;
  return (
    <Box
      component="img"
      src={src}
      alt=""
      loading="lazy"
      onError={(e: any) => (e.currentTarget.style.visibility = "hidden")}
      sx={{ width: size, height: size, objectFit: "contain", flexShrink: 0 }}
    />
  );
}

export function ErrorLine({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <Box sx={{ color: A.red, fontFamily: A.mono, fontSize: dfs(12), border: `1px solid ${A.red}`, background: A.redDim, p: 1, my: 1 }}>
      {error}
    </Box>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.25 }}>
      <TLabel tone="dim" size={11}>
        {children}
      </TLabel>
      {right}
    </Box>
  );
}

export const inputSx = {
  background: A.panel2,
  border: `1px solid ${A.lineBold}`,
  color: A.text,
  fontFamily: A.mono,
  fontSize: 13,
  padding: "8px 10px",
  borderRadius: "2px",
  outline: "none",
  minWidth: 0,
} as const;

/** Small native input styled for the terminal theme. */
export function TInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} style={{ ...inputSx, ...(props.style || {}) }} />;
}

export function TSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} style={{ ...inputSx, ...(props.style || {}) }} />;
}

/** Run an async action with busy/error state. Returns [run, busy, error, setError]. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e: any) {
      setError(e?.message || "Something went wrong.");
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);
  return { run, busy, error, setError };
}

/** Fetch with reload(); keeps previous data while reloading (no flicker on SignalR refresh). */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const my = ++seq.current;
    try {
      const d = await fnRef.current();
      if (my === seq.current) {
        setData(d);
        setError(null);
      }
    } catch (e: any) {
      if (my === seq.current) setError(e?.message || "Failed to load.");
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    setLoading(true);
    reload();
  }, deps);
  return { data, error, loading, reload, setData };
}
