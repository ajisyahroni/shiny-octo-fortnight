import TradingView from "@mathieuc/tradingview";
import { type TimeFrame } from "@mathieuc/tradingview";

// Store per-peer context so the message() hook can update the chart
const peerContexts = new Map<
  string,
  { setMarket: (symbol: string, timeframe: TimeFrame, range: number) => void }
>();

export default defineWebSocketHandler({
  async open(peer) {
    let closed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const client = new TradingView.Client();
    const chart = new client.Session.Chart();

    // ── Arm / re-arm timeout on every setMarket call ──────────────────────────
    function armTimeout() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (closed) return;
        peer.send(
          JSON.stringify({
            error: true,
            statusCode: 408,
            message: "Chart data request timed out",
          }),
        );
      }, 15_000);
    }

    // ── Shared setMarket helper (used by open + message) ──────────────────────
    function setMarket(symbol: string, timeframe: TimeFrame, range: number) {
      armTimeout();
      chart.setMarket(symbol, { timeframe, range, timezone: "Asia/Jakarta" });
    }

    // ── Register context so message() hook can reach setMarket ────────────────
    peerContexts.set(peer.id, { setMarket });

    // ── Initial params from URL ───────────────────────────────────────────────
    const url = new URL(peer.websocket.url as string);
    const initSymbol = url.searchParams.get("symbol") || "FX_IDC:XAUIDRG";
    const initTimeframe = (url.searchParams.get("period") as TimeFrame) || "1D";
    const initRange = parseInt(url.searchParams.get("range") || "50");
    setMarket(initSymbol, initTimeframe, initRange);

    // ── Forward chart updates to the client ───────────────────────────────────
    chart.onUpdate(() => {
      if (closed || !chart.periods?.length) return;
      // Data arrived → disarm the timeout (don't tear down the connection)
      if (timer) clearTimeout(timer);
      peer.send(
        JSON.stringify({
          data: chart.periods.map((period) => ({
            time: period.time,
            open: period.open,
            high: period.max,
            low: period.min,
            close: period.close,
            volume: period.volume,
          })),
        }),
      );
    });

    chart.onError((...err: any[]) => {
      if (closed) return;
      if (timer) clearTimeout(timer);
      peer.send(
        JSON.stringify({ error: true, statusCode: 500, message: err.join(" ") }),
      );
      client.end();
    });

    // ── Cleanup on disconnect ─────────────────────────────────────────────────
    peer.websocket.addEventListener?.("close", () => {
      closed = true;
      if (timer) clearTimeout(timer);
      peerContexts.delete(peer.id);
      client.end();
    });
  },

  // ── Handle incoming messages (setMarket commands) ─────────────────────────
  message(peer, event) {
    try {
      const raw =
        typeof event.data === "string" ? event.data : event.data.toString();
      const msg = JSON.parse(raw);

      if (msg.type === "setMarket") {
        const ctx = peerContexts.get(peer.id);
        if (!ctx) return;
        ctx.setMarket(
          msg.symbol || "FX_IDC:XAUIDRG",
          (msg.timeframe as TimeFrame) || "1D",
          parseInt(msg.range) || 50,
        );
      }
    } catch {
      // ignore malformed messages
    }
  },

  close(_peer) {
    // Cleanup is handled inside open() via the "close" event listener
  },
});
