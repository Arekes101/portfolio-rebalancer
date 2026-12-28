import { expect, test, vi } from "vitest";
import { createMarket } from "../src/market";
import { analyze } from "../src/rebalancing";
import type { Holding, Market } from "../src/types";

const holding = (symbol: string, quantity: number, targetAllocation: number, assetType = "INDIAN_STOCK") =>
  ({ symbol, quantity, targetAllocation, assetType }) as Holding;

/** Every Indian stock costs 1 rupee and everything else costs 1 dollar. */
const market: Market = {
  price: async (_symbol, assetType) => ({ amount: 1, currency: assetType === "INDIAN_STOCK" ? "INR" : "USD" }),
  usdToInr: vi.fn(async () => 80),
};

test.each([
  [55, "HOLD"],
  [55.01, "REDUCE"],
  [45, "HOLD"],
  [44.99, "INCREASE"],
])("a holding at %d percent with a target of 50 means %s", async (share, action) => {
  const [first] = await analyze([holding("A", share, 50), holding("B", 100 - share, 50)], market);
  expect(first.action).toBe(action);
});

test("converts dollars and suggests the amount that restores the target", async () => {
  const [stock, coin] = await analyze([holding("TCS", 80, 25), holding("BTC", 1, 75, "CRYPTO")], market);
  expect(stock).toMatchObject({ currentValue: 80, currentAllocation: 50, deviation: 25, action: "REDUCE" });
  expect(coin).toMatchObject({ currentPrice: 80, suggestedAmount: 40, action: "INCREASE", usdInrRate: 80 });
});

test("does not ask for the dollar rate when nothing is priced in dollars", async () => {
  vi.mocked(market.usdToInr).mockClear();
  const [only] = await analyze([holding("TCS", 1, 100)], market);
  expect(only.usdInrRate).toBeNull();
  expect(market.usdToInr).not.toHaveBeenCalled();
});

test("reads each price service and remembers the dollar rate", async () => {
  const replies: Record<string, unknown> = {
    "bharatstockapi.com": { latest_price: { close: 3000 } },
    "api.coingecko.com": { bitcoin: { usd: 90000 } },
    GLOBAL_QUOTE: { "Global Quote": { "05. price": "200.5" } },
    CURRENCY_EXCHANGE_RATE: { "Realtime Currency Exchange Rate": { "5. Exchange Rate": "85.2" } },
  };
  const request = vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input));
    return Response.json(replies[url.searchParams.get("function") ?? url.hostname]);
  });
  const live = createMarket({ bharatStock: "one", alphaVantage: "two" }, request);
  expect(await live.price("M&M", "INDIAN_STOCK")).toEqual({ amount: 3000, currency: "INR" });
  expect(request.mock.calls[0][0]).toContain("/stocks/M%26M");
  expect(await live.price("AAPL", "US_STOCK")).toEqual({ amount: 200.5, currency: "USD" });
  expect(await live.price("BTC", "CRYPTO")).toEqual({ amount: 90000, currency: "USD" });
  await expect(live.price("DOGE", "CRYPTO")).rejects.toThrow("Unsupported");
  request.mockClear();
  expect([await live.usdToInr(), await live.usdToInr()]).toEqual([85.2, 85.2]);
  expect(request).toHaveBeenCalledOnce();
});

test("a missing price is an error, not zero", async () => {
  const limited = createMarket({ bharatStock: "", alphaVantage: "" }, async () =>
    Response.json({ Information: "Daily limit reached" }),
  );
  await expect(limited.price("AAPL", "US_STOCK")).rejects.toThrow("No price for AAPL");
  await expect(limited.usdToInr()).rejects.toThrow("No USD to INR rate");
});
