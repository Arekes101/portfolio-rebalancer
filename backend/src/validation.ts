import { HttpError } from "./errors";
import { ASSET_TYPES, type AlertSettings, type AssetType, type Holding } from "./types";

const MAX_HOLDINGS = 50;

export function parseAssetType(value: unknown): AssetType {
  if (!ASSET_TYPES.includes(value as AssetType)) {
    throw new HttpError(400, `assetType must be one of ${ASSET_TYPES.join(", ")}`);
  }
  return value as AssetType;
}

export function parseSymbol(value: unknown): string {
  const symbol = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!/^[A-Z0-9][A-Z0-9.&-]{0,19}$/.test(symbol)) {
    throw new HttpError(400, "Enter a valid symbol");
  }
  return symbol;
}

function parseHolding(value: unknown): Holding {
  const input = (value ?? {}) as Record<string, unknown>;
  const symbol = parseSymbol(input.symbol);
  const { quantity, targetAllocation } = input;
  if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0) {
    throw new HttpError(400, `${symbol}: quantity must be greater than 0`);
  }
  if (typeof targetAllocation !== "number" || !(targetAllocation >= 0 && targetAllocation <= 100)) {
    throw new HttpError(400, `${symbol}: target allocation must be between 0 and 100`);
  }
  return { symbol, assetType: parseAssetType(input.assetType), quantity, targetAllocation };
}

export function parseHoldings(value: unknown): Holding[] {
  if (!Array.isArray(value) || value.length > MAX_HOLDINGS) {
    throw new HttpError(400, `holdings must be a list of at most ${MAX_HOLDINGS}`);
  }
  const holdings = value.map(parseHolding);
  const seen = new Set<string>();
  for (const { symbol, assetType } of holdings) {
    const key = `${symbol} ${assetType}`;
    if (seen.has(key)) {
      throw new HttpError(400, `Duplicate holding: ${symbol}`);
    }
    seen.add(key);
  }
  return holdings;
}

export function parseAlertSettings(value: unknown): AlertSettings {
  const { emailAlertsEnabled, alertTime } = (value ?? {}) as Record<string, unknown>;
  if (typeof emailAlertsEnabled !== "boolean") {
    throw new HttpError(400, "emailAlertsEnabled must be true or false");
  }
  if (typeof alertTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(alertTime)) {
    throw new HttpError(400, "alertTime must be in HH:MM format");
  }
  return { emailAlertsEnabled, alertTime };
}
