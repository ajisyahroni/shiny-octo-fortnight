// server/utils/tvClient.ts
import TradingView from "@mathieuc/tradingview";

/**
 * Creates an authenticated (or anonymous) TradingView client.
 * Call this inside each server route.
 */
export async function createTVClient() {
  const config = useRuntimeConfig();

  const client = new TradingView.Client({
    token:
      config.tvUsername && config.tvPassword
        ? await TradingView.getUser(config.tvUsername, config.tvPassword).then(
            (u) => u.authToken,
          )
        : undefined,
  });

  return client;
}
