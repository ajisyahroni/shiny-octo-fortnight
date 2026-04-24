import TradingView from "@mathieuc/tradingview";
import { type TimeFrame } from "@mathieuc/tradingview";

export default defineWebSocketHandler({
  async open(peer) {
    const url = new URL(peer.websocket.url as string);
    const symbol = url.searchParams.get("symbol") || "FX_IDC:XAUIDRG";
    const timeframe: TimeFrame =
      (url.searchParams.get("period") as TimeFrame) || "1D";
    const range = parseInt(url.searchParams.get("range") || "50");

    const client = new TradingView.Client();
    const chart = new client.Session.Chart();

    chart.setMarket(symbol, {
      timeframe,
      range,
      timezone: "Asia/Jakarta",
    });

    chart.onUpdate(() => {
      if (!chart.periods?.length) return;
      peer.send(
        {
          symbol,
          timeframe,
          range,
          data: chart.periods.map((period) => ({
            time: period.time,
            open: period.open,
            high: period.max,
            low: period.min,
            close: period.close,
            volume: period.volume,
          })),
        },
        { compress: true },
      );
    });

    chart.onError((...err: any[]) => {
      peer.send(createError({ statusCode: 500, message: err.join(" ") }), {
        compress: true,
      });
      client.end();
    });

    setTimeout(() => {
      peer.send(
        createError({
          statusCode: 408,
          message: "Chart data request timed out",
        }),
        { compress: true },
      );
      client.end();
    }, 15_000);
  },
  close(peer) {
    peer.send("WebSocket connection closed");
  },
});
