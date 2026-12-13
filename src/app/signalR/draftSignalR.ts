import { useEffect, useRef, useState } from "react";
import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";

/**
 * All-Sport Draft live updates. Separate from the auction hub: joins group draft-{poolId} on /draft-hub
 * and calls onChange for "DraftStateChanged" / "StandingsChanged". Payloads carry only { poolId };
 * the page refetches over HTTP. On reconnect it rejoins and refetches (catch up on missed picks).
 */
export function useDraftHub(poolId: number | undefined, onChange: (kind: "draft" | "standings") => void) {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onChange);
  handler.current = onChange;

  useEffect(() => {
    if (!poolId) return;
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const conn: HubConnection = new HubConnectionBuilder()
      .withUrl(`${process.env.REACT_APP_AUCTION_API_URL}/draft-hub`)
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    conn.on("DraftStateChanged", (msg: { poolId: number }) => {
      if (msg?.poolId === poolId) handler.current("draft");
    });
    conn.on("StandingsChanged", (msg: { poolId: number }) => {
      if (msg?.poolId === poolId) handler.current("standings");
    });
    conn.onreconnecting(() => setConnected(false));
    conn.onreconnected(async () => {
      await conn.invoke("JoinPool", poolId).catch(() => undefined);
      setConnected(true);
      handler.current("draft");
    });
    // withAutomaticReconnect gives up after ~4 tries (phone asleep, VM restart). Keep retrying with backoff
    // for the life of the page, and catch up whenever the tab becomes visible again.
    let attempt = 0;
    const scheduleStart = () => {
      if (stopped || retry) return;
      const delay = Math.min(60000, 5000 * 2 ** Math.min(attempt, 4));
      attempt++;
      retry = setTimeout(() => {
        retry = undefined;
        start();
      }, delay);
    };
    conn.onclose(() => {
      setConnected(false);
      scheduleStart();
    });

    const start = async () => {
      if (stopped || conn.state !== HubConnectionState.Disconnected) return;
      try {
        await conn.start();
        if (stopped) return;
        await conn.invoke("JoinPool", poolId);
        attempt = 0;
        setConnected(true);
        handler.current("draft"); // missed events while down
      } catch {
        scheduleStart();
      }
    };
    start();

    const onVisible = () => {
      if (document.visibilityState !== "visible" || stopped) return;
      handler.current("draft");
      if (conn.state === HubConnectionState.Disconnected) {
        if (retry) clearTimeout(retry);
        retry = undefined;
        attempt = 0;
        start();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      if (retry) clearTimeout(retry);
      document.removeEventListener("visibilitychange", onVisible);
      if (conn.state === HubConnectionState.Connected) conn.invoke("LeavePool", poolId).catch(() => undefined);
      conn.stop().catch(() => undefined);
    };
  }, [poolId]);

  return connected;
}
