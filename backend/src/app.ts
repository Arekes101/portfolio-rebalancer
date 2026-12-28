import cors from "cors";
import express, { type ErrorRequestHandler, type RequestHandler } from "express";
import { HttpError } from "./errors";
import { analyze, targetsAddUp, targetTotal } from "./rebalancing";
import type { AlertSettings, Services, StoredPortfolio } from "./types";
import { parseAlertSettings, parseAssetType, parseHoldings, parseSymbol } from "./validation";

export const DEFAULT_ALERTS: AlertSettings = { emailAlertsEnabled: true, alertTime: "12:00" };

const portfolioView = ({ userId, portfolioId, name, holdings }: StoredPortfolio) => ({
  id: portfolioId,
  userId,
  name,
  holdings: holdings ?? [],
});

const settingsView = (portfolio: StoredPortfolio) => ({
  emailAlertsEnabled: portfolio.emailAlertsEnabled ?? DEFAULT_ALERTS.emailAlertsEnabled,
  alertTime: portfolio.alertTime ?? DEFAULT_ALERTS.alertTime,
  email: portfolio.userId,
});

function found<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new HttpError(404, "Portfolio not found");
  }
  return value;
}

const handleError: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({ message: error.message });
  } else if (error?.expose && error.status) {
    // The request itself could not be read, for example because of broken JSON.
    response.status(error.status).json({ message: "The request could not be read" });
  } else {
    console.error(error);
    response.status(500).json({ message: "Something went wrong" });
  }
};

export function createApp({ store, market, sendEmail, verifyToken }: Services, allowedOrigins: string[]) {
  /** Works out who is calling from their token. Nothing in the request itself can choose the user. */
  const requireUser: RequestHandler = async (request, response, next) => {
    const token = /^Bearer (\S+)$/.exec(request.headers.authorization ?? "")?.[1];
    if (!token) {
      throw new HttpError(401, "Sign in first");
    }
    try {
      response.locals.userId = await verifyToken(token);
    } catch {
      throw new HttpError(401, "Your session has expired. Sign in again.");
    }
    next();
  };

  const portfolios = express.Router();
  portfolios.use(requireUser);

  portfolios.post("/", async (request, response) => {
    const { userId } = response.locals;
    const name = typeof request.body?.name === "string" ? request.body.name.trim() : "";
    if (!name || name.length > 100) {
      throw new HttpError(400, "name must have 1 to 100 characters");
    }
    let portfolio = await store.get(userId, "default");
    if (!portfolio) {
      portfolio = { userId, portfolioId: "default", name, holdings: [] };
      await store.create(portfolio);
    }
    response.status(201).json(portfolioView(portfolio));
  });

  portfolios.get("/:id", async (request, response) => {
    response.json(portfolioView(found(await store.get(response.locals.userId, request.params.id))));
  });

  portfolios.put("/:id/holdings", async (request, response) => {
    const holdings = parseHoldings(request.body?.holdings);
    response.json(portfolioView(found(await store.update(response.locals.userId, request.params.id, { holdings }))));
  });

  portfolios.post("/:id/holdings", async (request, response) => {
    const { userId } = response.locals;
    const [holding] = parseHoldings([request.body]);
    const portfolio = found(await store.get(userId, request.params.id));
    const others = portfolio.holdings.filter(
      ({ symbol, assetType }) => symbol !== holding.symbol || assetType !== holding.assetType,
    );
    const holdings = parseHoldings([...others, holding]);
    if (targetTotal(holdings) > 100) {
      throw new HttpError(400, `Target allocation cannot exceed 100%. Current total: ${targetTotal(holdings)}%`);
    }
    response.json(portfolioView(found(await store.update(userId, request.params.id, { holdings }))));
  });

  portfolios.delete("/:id/holdings/:symbol", async (request, response) => {
    const { userId } = response.locals;
    const symbol = parseSymbol(request.params.symbol);
    const assetType = parseAssetType(request.query.assetType);
    const portfolio = found(await store.get(userId, request.params.id));
    const holdings = portfolio.holdings.filter((item) => item.symbol !== symbol || item.assetType !== assetType);
    if (holdings.length === portfolio.holdings.length) {
      throw new HttpError(404, "Holding not found");
    }
    response.json(portfolioView(found(await store.update(userId, request.params.id, { holdings }))));
  });

  portfolios.post("/:id/analyze", async (request, response) => {
    const portfolio = found(await store.get(response.locals.userId, request.params.id));
    if (portfolio.holdings.length === 0) {
      throw new HttpError(400, "Portfolio has no holdings");
    }
    if (!targetsAddUp(portfolio.holdings)) {
      const total = targetTotal(portfolio.holdings);
      throw new HttpError(400, `Target allocation must equal 100%. Current total: ${total}%`);
    }
    try {
      const analysis = await analyze(portfolio.holdings, market);
      response.json({ portfolioId: portfolio.portfolioId, portfolioName: portfolio.name, analysis });
    } catch (error) {
      console.error(error);
      throw new HttpError(502, "Live prices are not available for every holding. Check the symbols or try later.");
    }
  });

  portfolios.get("/:id/settings", async (request, response) => {
    response.json(settingsView(found(await store.get(response.locals.userId, request.params.id))));
  });

  portfolios.put("/:id/settings", async (request, response) => {
    const settings = parseAlertSettings(request.body);
    response.json(settingsView(found(await store.update(response.locals.userId, request.params.id, settings))));
  });

  portfolios.post("/:id/settings/test-email", async (_request, response) => {
    await sendEmail(
      response.locals.userId,
      "Portfolio Rebalancer Test Email",
      "Your Portfolio Rebalancer email alerts are working correctly.",
    );
    response.json({ message: "Test email sent successfully" });
  });

  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json());
  app.get("/", (_request, response) => {
    response.json({ message: "Portfolio Rebalancer API is running" });
  });
  app.use("/portfolio", portfolios);
  app.use((_request, response) => {
    response.status(404).json({ message: "Not found" });
  });
  app.use(handleError);
  return app;
}
