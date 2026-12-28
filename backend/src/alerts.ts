import { DEFAULT_ALERTS } from "./app";
import { analyze, targetsAddUp, type Suggestion } from "./rebalancing";
import type { Services } from "./types";

export function hourInIndia(now: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(now),
  );
}

function message(name: string, suggestions: Suggestion[]): string {
  const lines = suggestions.map(
    (item) =>
      `${item.symbol} - ${item.action} - Current: ${item.currentAllocation}% - ` +
      `Target: ${item.targetAllocation}% - Suggested Amount: ₹${item.suggestedAmount}`,
  );
  return [
    "Portfolio Rebalancing Alert",
    `Portfolio: ${name}`,
    lines.join("\n"),
    "This is an automated portfolio monitoring alert.\n" +
      "Please review the suggestions before making any investment decision.",
  ].join("\n\n");
}

/** Emails everyone whose alert hour has come and whose holdings have drifted. Runs every hour. */
export async function sendAlerts(
  { store, market, sendEmail }: Pick<Services, "store" | "market" | "sendEmail">,
  now = new Date(),
) {
  const hour = hourInIndia(now);
  const result = { sent: 0, failed: 0 };
  for await (const portfolio of store.all()) {
    const { emailAlertsEnabled, alertTime } = { ...DEFAULT_ALERTS, ...portfolio };
    const holdings = portfolio.holdings ?? [];
    if (!emailAlertsEnabled || Number(alertTime.slice(0, 2)) !== hour || !targetsAddUp(holdings)) {
      continue;
    }
    try {
      const drifted = (await analyze(holdings, market)).filter((item) => item.action !== "HOLD");
      if (drifted.length > 0) {
        await sendEmail(portfolio.userId, "Portfolio Rebalancing Alert", message(portfolio.name, drifted));
        result.sent++;
      }
    } catch (error) {
      // One portfolio must not stop the alerts for the others.
      result.failed++;
      console.error("A portfolio could not be checked:", error);
    }
  }
  console.log(`Alerts for ${hour}:00: ${result.sent} sent, ${result.failed} failed`);
  return result;
}
