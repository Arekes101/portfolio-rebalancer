export const ASSET_TYPES = ["INDIAN_STOCK", "US_STOCK", "CRYPTO"] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export interface Holding {
  symbol: string;
  assetType: AssetType;
  quantity: number;
  targetAllocation: number;
}

export interface AlertSettings {
  emailAlertsEnabled: boolean;
  /** Hour of the daily check in India, as HH:MM. */
  alertTime: string;
}

export interface StoredPortfolio extends Partial<AlertSettings> {
  /** The owner's verified email address. */
  userId: string;
  portfolioId: string;
  name: string;
  holdings: Holding[];
}

export interface Store {
  get(userId: string, portfolioId: string): Promise<StoredPortfolio | undefined>;
  create(portfolio: StoredPortfolio): Promise<void>;
  /** Changes some fields. Returns undefined if the portfolio does not exist. */
  update(
    userId: string,
    portfolioId: string,
    changes: Partial<Pick<StoredPortfolio, "holdings" | keyof AlertSettings>>,
  ): Promise<StoredPortfolio | undefined>;
  all(): AsyncIterable<StoredPortfolio>;
}

export interface Price {
  amount: number;
  currency: "INR" | "USD";
}

export interface Market {
  price(symbol: string, assetType: AssetType): Promise<Price>;
  usdToInr(): Promise<number>;
}

export type SendEmail = (to: string, subject: string, text: string) => Promise<void>;

/** Returns the email address of the person a sign-in token belongs to, or throws. */
export type VerifyToken = (token: string) => Promise<string>;

export interface Services {
  store: Store;
  market: Market;
  sendEmail: SendEmail;
  verifyToken: VerifyToken;
}
