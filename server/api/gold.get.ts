import TradingView from "@mathieuc/tradingview";
import { TimeFrame } from "@mathieuc/tradingview";
import { formatDateTime } from "../utils/dateformatter";

export default defineEventHandler(async (event) => {
    const query = getQuery(event);

    const symbol = (query.symbol as string) || "FX_IDC:XAUIDRG";
    const timeframe = (query.timeframe as TimeFrame) || "1D";

    // 5 tahun daily ≈ 5 * 365 = 1825 data point
    const range = parseInt(query.range as string) || 1825;

    const client = new TradingView.Client();
    const chart = new client.Session.Chart();

    return await new Promise((resolve, reject) => {
        let resolved = false;

        // timeout (biar ga ngegantung)
        const timeout = setTimeout(() => {
            if (resolved) return;
            resolved = true;
            client.end();
            reject({
                statusCode: 408,
                statusMessage: "Request timeout",
            });
        }, 15000);

        chart.setMarket(symbol, {
            timeframe,
            range,
            timezone: "Asia/Jakarta",
        });

        chart.onUpdate(() => {
            if (!chart.periods?.length || resolved) return;

            clearTimeout(timeout);
            resolved = true;

            const data = chart.periods.map((p) => {
                const date = formatDateTime(p.time)
                return ({
                    datetime: date.datetime,
                    date: date.date,
                    timestamp: p.time,
                    open: p.open,
                    high: p.max,
                    low: p.min,
                    close: p.close,
                    volume: p.volume,
                });
            });

            client.end();
            resolve({ data });
        });

        chart.onError((...err: any[]) => {
            if (resolved) return;

            clearTimeout(timeout);
            resolved = true;
            client.end();

            reject({
                statusCode: 500,
                statusMessage: err.join(" "),
            });
        });
    });
});