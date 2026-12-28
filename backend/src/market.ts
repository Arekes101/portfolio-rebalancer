import type { Market, Price } from "./types";

const TIMEOUT_MS = 8000;
const RATE_CACHE_MS = 5 * 60 * 1000;
const COIN_IDS: Record<string, string> = { BTC: "bitcoin", ETH: "ethereum", SOL: "solana" };

interface Keys {
  bharatStock: string;
  alphaVantage: string;
}

/** Gets live prices from BharatStock, Alpha Vantage and CoinGecko. */
export function createMarket(keys: Keys, request: typeof fetch = fetch): Market {
  let rate: { value: number; at: number } | undefined;

  async function getJson(url: string, params: Record<string, string> = {}, headers = {}): Promise<any> {
    const query = new URLSearchParams(params);
    const response = await request(query.size ? `${url}?${query}` : url, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`${new URL(url).hostname} answered ${response.status}`);
    }
    return response.json();
  }

  function positive(value: unknown, what: string): number {
    const number = Number(value);
    if (!(number > 0)) {
      throw new Error(`No ${what} available`);
    }
    return number;
  }

  const alphaVantage = (params: Record<string, string>) =>
    getJson("https://www.alphavantage.co/query", { ...params, apikey: keys.alphaVantage });

  return {
    async price(symbol, assetType): Promise<Price> {
      if (assetType === "INDIAN_STOCK") {
        const url = `https://bharatstockapi.com/v1/stocks/${encodeURIComponent(symbol)}`;
        const data = await getJson(url, {}, { "X-API-Key": keys.bharatStock });
        return { amount: positive(data.latest_price?.close, `price for ${symbol}`), currency: "INR" };
      }
      if (assetType === "US_STOCK") {
        const data = await alphaVantage({ function: "GLOBAL_QUOTE", symbol });
        return { amount: positive(data["Global Quote"]?.["05. price"], `price for ${symbol}`), currency: "USD" };
      }
      const id = COIN_IDS[symbol];
      if (!id) {
        throw new Error(`Unsupported crypto: ${symbol}`);
      }
      const data = await getJson("https://api.coingecko.com/api/v3/simple/price", { ids: id, vs_currencies: "usd" });
      return { amount: positive(data[id]?.usd, `price for ${symbol}`), currency: "USD" };
    },

    async usdToInr() {
      if (!rate || Date.now() - rate.at > RATE_CACHE_MS) {
        const data = await alphaVantage({
          function: "CURRENCY_EXCHANGE_RATE",
          from_currency: "USD",
          to_currency: "INR",
        });
        const value = data["Realtime Currency Exchange Rate"]?.["5. Exchange Rate"];
        rate = { value: positive(value, "USD to INR rate"), at: Date.now() };
      }
      return rate.value;
    },
  };
}
