export const ASSET_TYPES = {
  INDIAN_STOCK: { label: "Indian Stock", badge: "indian" },
  US_STOCK: { label: "US Stock", badge: "us" },
  CRYPTO: { label: "Crypto", badge: "crypto" },
};

export const holdingKey = ({ symbol, assetType }) => `${symbol} ${assetType}`;

export const targetTotal = (holdings) =>
  holdings.reduce((sum, holding) => sum + (Number(holding.targetAllocation) || 0), 0);

export const targetsAddUp = (holdings) => Math.abs(targetTotal(holdings) - 100) <= 0.001;

export const rupees = (amount, digits = 2) =>
  `₹${Number(amount).toLocaleString("en-IN", { maximumFractionDigits: digits })}`;

/** Turns text from the form into a holding. Throws an error with a message for the user. */
export function parseHolding({ symbol, assetType, quantity, targetAllocation }) {
  const parsed = {
    symbol: symbol.trim().toUpperCase(),
    assetType,
    quantity: Number(quantity),
    targetAllocation: Number(targetAllocation),
  };
  if (!parsed.symbol) {
    throw new Error("Enter a symbol.");
  }
  if (!(parsed.quantity > 0)) {
    throw new Error(`${parsed.symbol}: quantity must be greater than 0.`);
  }
  if (String(targetAllocation).trim() === "" || !(parsed.targetAllocation >= 0 && parsed.targetAllocation <= 100)) {
    throw new Error(`${parsed.symbol}: target allocation must be between 0 and 100.`);
  }
  return parsed;
}
