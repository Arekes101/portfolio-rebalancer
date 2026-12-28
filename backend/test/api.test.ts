import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { hourInIndia, sendAlerts } from "../src/alerts";
import { createApp } from "../src/app";
import type { Services, StoredPortfolio } from "../src/types";

const saved = new Map<string, StoredPortfolio>();
const key = (userId: string, id: string) => `${userId}/${id}`;
const sendEmail = vi.fn(async (_to: string, _subject: string, _text: string) => {});

const services: Services = {
  store: {
    get: async (userId, id) => saved.get(key(userId, id)),
    create: async (portfolio) => void saved.set(key(portfolio.userId, portfolio.portfolioId), portfolio),
    async update(userId, id, changes) {
      const current = saved.get(key(userId, id));
      if (!current) return undefined;
      saved.set(key(userId, id), { ...current, ...changes });
      return saved.get(key(userId, id));
    },
    async *all() {
      yield* saved.values();
    },
  },
  market: {
    async price(symbol) {
      if (symbol === "BROKEN") throw new Error("secret detail");
      return { amount: 100, currency: "INR" };
    },
    usdToInr: async () => 80,
  },
  sendEmail,
  async verifyToken(token) {
    if (!token.startsWith("token-")) throw new Error("bad token");
    return `${token.slice(6)}@example.com`;
  },
};

const app = createApp(services, ["https://app.example.com"]);
let server: ReturnType<typeof app.listen>;
let base: string;

beforeAll(async () => {
  await new Promise<void>((ready) => {
    server = app.listen(0, "127.0.0.1", () => ready());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/portfolio`;
});
afterAll(() => void server.close());
beforeEach(() => {
  saved.clear();
  sendEmail.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

async function call(user: string | null, method: string, path: string, body?: unknown) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(user && { Authorization: `Bearer token-${user}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

const stock = (symbol: string, quantity: number, targetAllocation: number) => ({
  symbol,
  assetType: "INDIAN_STOCK",
  quantity,
  targetAllocation,
});

test("every portfolio route needs a valid token", async () => {
  const routes = [
    ["POST", ""],
    ["GET", "/default"],
    ["PUT", "/default/holdings"],
    ["POST", "/default/holdings"],
    ["DELETE", "/default/holdings/TCS"],
    ["POST", "/default/analyze"],
    ["GET", "/default/settings"],
    ["PUT", "/default/settings"],
    ["POST", "/default/settings/test-email"],
  ];
  for (const [method, path] of routes) {
    expect((await call(null, method, path)).status, `${method} ${path}`).toBe(401);
  }
  const forged = await fetch(`${base}/default`, { headers: { Authorization: "Bearer forged" } });
  expect(forged.status).toBe(401);
  expect(sendEmail).not.toHaveBeenCalled();
});

test("nobody can reach another person's portfolio by sending their address", async () => {
  await call("asha", "POST", "", { name: "Asha's" });
  await call("asha", "PUT", "/default/holdings", { holdings: [stock("TCS", 1, 100)] });

  expect((await call("ravi", "GET", "/default?userId=asha@example.com")).status).toBe(404);
  const change = { userId: "asha@example.com", holdings: [] };
  expect((await call("ravi", "PUT", "/default/holdings", change)).status).toBe(404);
  expect((await call("ravi", "POST", "", { userId: "asha@example.com", name: "Mine" })).data.name).toBe("Mine");
  expect((await call("asha", "GET", "/default")).data.holdings).toHaveLength(1);
});

test("test emails only go to the person who is signed in", async () => {
  await call("asha", "POST", "/default/settings/test-email", { email: "victim@example.com" });
  expect(sendEmail.mock.calls.map(([to]) => to)).toEqual(["asha@example.com"]);
});

test("signing in again keeps the existing portfolio", async () => {
  await call("asha", "POST", "", { name: "First" });
  await call("asha", "PUT", "/default/holdings", { holdings: [stock("TCS", 1, 100)] });
  const again = await call("asha", "POST", "", { name: "Second" });
  expect(again.data).toMatchObject({ id: "default", name: "First", holdings: [{ symbol: "TCS" }] });
});

test("holdings can be added, replaced and removed", async () => {
  await call("asha", "POST", "", { name: "Mine" });
  await call("asha", "POST", "/default/holdings", stock("tcs", 1, 60));
  await call("asha", "POST", "/default/holdings", stock("INFY", 1, 40));
  expect((await call("asha", "POST", "/default/holdings", stock("TCS", 5, 61))).status).toBe(400);
  const replaced = await call("asha", "POST", "/default/holdings", stock("TCS", 5, 50));
  expect(replaced.data.holdings).toEqual([stock("INFY", 1, 40), stock("TCS", 5, 50)]);
  const removed = await call("asha", "DELETE", "/default/holdings/INFY?assetType=INDIAN_STOCK");
  expect(removed.data.holdings).toEqual([stock("TCS", 5, 50)]);
  expect((await call("asha", "DELETE", "/default/holdings/INFY?assetType=INDIAN_STOCK")).status).toBe(404);
});

test.each([
  ["a negative quantity", [stock("TCS", -1, 100)]],
  ["text as quantity", [{ ...stock("TCS", 1, 100), quantity: "many" }]],
  ["a target above 100", [stock("TCS", 1, 101)]],
  ["an unknown type", [{ ...stock("TCS", 1, 100), assetType: "GOLD" }]],
  ["a path as symbol", [stock("../admin", 1, 100)]],
  ["duplicates", [stock("TCS", 1, 50), stock("tcs", 1, 50)]],
  ["something that is not a list", "TCS"],
])("refuses %s", async (_name, holdings) => {
  await call("asha", "POST", "", { name: "Mine" });
  expect((await call("asha", "PUT", "/default/holdings", { holdings })).status).toBe(400);
});

test("analysis needs targets of 100% and hides internal errors", async () => {
  await call("asha", "POST", "", { name: "Mine" });
  expect((await call("asha", "POST", "/default/analyze")).data.message).toBe("Portfolio has no holdings");
  await call("asha", "PUT", "/default/holdings", { holdings: [stock("TCS", 1, 90)] });
  expect((await call("asha", "POST", "/default/analyze")).data.message).toContain("90%");
  await call("asha", "PUT", "/default/holdings", { holdings: [stock("TCS", 3, 50), stock("INFY", 1, 50)] });
  const { data } = await call("asha", "POST", "/default/analyze");
  expect(data.analysis.map((item: { action: string }) => item.action)).toEqual(["REDUCE", "INCREASE"]);
  await call("asha", "PUT", "/default/holdings", { holdings: [stock("BROKEN", 1, 100)] });
  const broken = await call("asha", "POST", "/default/analyze");
  expect(broken.status).toBe(502);
  expect(JSON.stringify(broken.data)).not.toContain("secret");
});

test("alert settings have defaults and are checked", async () => {
  await call("asha", "POST", "", { name: "Mine" });
  const defaults = { emailAlertsEnabled: true, alertTime: "12:00", email: "asha@example.com" };
  expect((await call("asha", "GET", "/default/settings")).data).toEqual(defaults);
  const change = { emailAlertsEnabled: false, alertTime: "09:00", email: "victim@example.com" };
  expect((await call("asha", "PUT", "/default/settings", change)).data).toEqual({ ...change, email: "asha@example.com" });
  expect((await call("asha", "PUT", "/default/settings", { ...change, alertTime: "24:00" })).status).toBe(400);
  expect((await call("ravi", "PUT", "/default/settings", change)).status).toBe(404);
});

test("only the known website may call the API from a browser", async () => {
  const origin = async (value: string) =>
    (await fetch(`${base}/default`, { headers: { Origin: value } })).headers.get("access-control-allow-origin");
  expect(await origin("https://app.example.com")).toBe("https://app.example.com");
  expect(await origin("https://evil.example.com")).not.toBe("https://evil.example.com");
});

test("alerts reach the right people at the right hour, even if one portfolio fails", async () => {
  const noonInIndia = new Date("2026-01-15T06:30:00Z");
  const drifted = [stock("TCS", 3, 50), stock("INFY", 1, 50)];
  const add = (user: string, changes: object) =>
    services.store.create({ userId: user, portfolioId: "default", name: user, holdings: drifted, ...changes } as StoredPortfolio);
  await add("broken", { holdings: [stock("BROKEN", 1, 100)] });
  await add("drifted", {});
  await add("off", { emailAlertsEnabled: false });
  await add("later", { alertTime: "18:00" });
  await add("balanced", { holdings: [stock("TCS", 1, 50), stock("INFY", 1, 50)] });
  await add("incomplete", { holdings: [stock("TCS", 1, 50)] });
  await add("empty", { holdings: [] });

  expect(await sendAlerts(services, noonInIndia)).toEqual({ sent: 1, failed: 1 });
  expect(sendEmail).toHaveBeenCalledOnce();
  expect(sendEmail.mock.calls[0][0]).toBe("drifted");
  expect(sendEmail.mock.calls[0][2]).toContain("TCS - REDUCE - Current: 75% - Target: 50% - Suggested Amount: ₹100");
});

test("midnight in India is hour 0", () => {
  expect(hourInIndia(new Date("2026-01-14T18:30:00Z"))).toBe(0);
});
