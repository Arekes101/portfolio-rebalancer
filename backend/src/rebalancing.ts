import type { AssetType, Holding, Market } from "./types";

/** How far a holding may drift from its target, in percentage points. */
export const THRESHOLD = 5;

export interface Suggestion {
  symbol: string;
  assetType: AssetType;
  quantity: number;
  targetAllocation: number;
  currentPrice: number;
  currentValue: number;
  currentAllocation: number;
  deviation: number;
  action: "INCREASE" | "HOLD" | "REDUCE";
  suggestedAmount: number;
  usdInrRate: number | null;
}

const round = (value: number) => Number(value.toFixed(2));

export function targetsAddUp(holdings: Holding[]): boolean {
  return Math.abs(targetTotal(holdings) - 100) <= 0.001;
}

export function targetTotal(holdings: Holding[]): number {
  return holdings.reduce((sum, holding) => sum + holding.targetAllocation, 0);
}

/** Compares each holding's share of the total value with its target. All amounts are in INR. */
export async function analyze(holdings: Holding[], market: Market): Promise<Suggestion[]> {
  const needsRate = holdings.some((holding) => holding.assetType !== "INDIAN_STOCK");
  const usdInr = needsRate ? await market.usdToInr() : null;

  // One at a time, because the free price services limit how many requests they accept at once.
  const priced = [];
  for (const holding of holdings) {
    const { amount, currency } = await market.price(holding.symbol, holding.assetType);
    const price = currency === "USD" ? amount * (usdInr ?? (await market.usdToInr())) : amount;
    priced.push({ holding, price, value: holding.quantity * price });
  }

  const total = priced.reduce((sum, { value }) => sum + value, 0);
  if (!(total > 0)) {
    throw new Error("The portfolio has no value");
  }
  return priced.map(({ holding, price, value }) => {
    const share = (value / total) * 100;
    // Rounded first, so that floating-point noise cannot push a drift of exactly 5 over the threshold.
    const deviation = round(share - holding.targetAllocation);
    return {
      ...holding,
      currentPrice: round(price),
      currentValue: round(value),
      currentAllocation: round(share),
      deviation,
      action: deviation > THRESHOLD ? "REDUCE" : deviation < -THRESHOLD ? "INCREASE" : "HOLD",
      suggestedAmount: round(Math.abs(total * (holding.targetAllocation / 100) - value)),
      usdInrRate: usdInr === null ? null : round(usdInr),
    };
  });
}
