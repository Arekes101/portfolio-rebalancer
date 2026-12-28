import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import { parseHolding, targetsAddUp } from "./portfolio";

let requests;
let replies;
let auth;

beforeEach(() => {
  requests = [];
  replies = {
    "POST /portfolio": { id: "default", name: "My Portfolio", holdings: [] },
    "GET /portfolio/default/settings": { emailAlertsEnabled: false, alertTime: "09:00" },
  };
  auth = {
    currentEmail: async () => "asha@example.com",
    token: async () => "the-token",
    signIn: vi.fn(async () => "asha@example.com"),
    signOut: vi.fn(),
    register: vi.fn(async () => {}),
    confirm: vi.fn(async () => {}),
  };
  vi.stubGlobal("fetch", async (url, { method, headers, body }) => {
    const route = `${method} ${new URL(url).pathname}`;
    const sent = body ? JSON.parse(body) : undefined;
    requests.push({ route, sent, token: headers.Authorization });
    const reply = typeof replies[route] === "function" ? replies[route](sent) : replies[route];
    return reply instanceof Response ? reply : Response.json(reply);
  });
});
afterEach(cleanup);

const open = () => render(<App auth={auth} apiUrl="https://api.test" />);

async function add(symbol, quantity, target) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Symbol"), symbol);
  await user.type(screen.getByLabelText("Quantity"), quantity);
  await user.type(screen.getByLabelText("Target Allocation (%)"), target);
  await user.click(screen.getByRole("button", { name: "Add Holding" }));
}

test("add, save and analyze a holding", async () => {
  replies["PUT /portfolio/default/holdings"] = ({ holdings }) => ({ holdings });
  replies["POST /portfolio/default/analyze"] = {
    analysis: [
      {
        symbol: "TCS",
        assetType: "INDIAN_STOCK",
        quantity: 2.5,
        currentPrice: 3000,
        currentValue: 7500,
        currentAllocation: 100,
        targetAllocation: 100,
        deviation: 0,
        action: "HOLD",
        suggestedAmount: 0,
      },
    ],
  };
  const user = userEvent.setup();
  open();
  await add("tcs", "2.5", "100");
  expect(screen.getByRole("button", { name: "Analyze Portfolio" }).disabled).toBe(true);
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  await screen.findByText("Changes saved.");
  await user.click(screen.getByRole("button", { name: "Analyze Portfolio" }));
  expect(await screen.findByText("HOLD")).toBeTruthy();

  const save = requests.find(({ route }) => route === "PUT /portfolio/default/holdings");
  expect(save.sent).toEqual({
    holdings: [{ symbol: "TCS", assetType: "INDIAN_STOCK", quantity: 2.5, targetAllocation: 100 }],
  });
  expect(requests.every(({ token }) => token === "Bearer the-token")).toBe(true);
});

test("the same holding cannot be added twice", async () => {
  open();
  await add("TCS", "1", "50");
  await add("tcs", "1", "50");
  expect(screen.getByRole("alert").textContent).toContain("already in your portfolio");
});

test("saved alert settings are shown and can be changed", async () => {
  replies["PUT /portfolio/default/settings"] = (sent) => sent;
  const user = userEvent.setup();
  open();
  const toggle = await screen.findByRole("switch");
  await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("false"));
  expect(screen.getByLabelText("Alert Time").value).toBe("09:00");
  await user.click(toggle);
  await user.click(screen.getByRole("button", { name: "Save Email Settings" }));
  await within(screen.getByRole("status")).findByText("Email settings saved.");
  expect(requests.at(-1).sent).toEqual({ emailAlertsEnabled: true, alertTime: "09:00" });
});

test("an expired session returns to the sign-in page", async () => {
  replies["POST /portfolio"] = () => Response.json({ message: "Expired" }, { status: 401 });
  open();
  expect(await screen.findByRole("button", { name: "Sign In" })).toBeTruthy();
  expect(auth.signOut).toHaveBeenCalled();
});

test("register, verify the address and land in the portfolio", async () => {
  auth.currentEmail = async () => null;
  const user = userEvent.setup();
  open();
  await user.click(await screen.findByRole("button", { name: "Create one" }));
  await user.type(screen.getByLabelText("Email"), "asha@example.com");
  await user.type(screen.getByLabelText("Password"), "Example-pass1");
  await user.click(screen.getByRole("button", { name: "Create Account" }));
  await user.type(await screen.findByLabelText("Verification code"), "123456");
  await user.click(screen.getByRole("button", { name: "Verify Email" }));
  expect(await screen.findByText("No holdings yet. Add your first investment below.")).toBeTruthy();
  expect(auth.confirm).toHaveBeenCalledWith("asha@example.com", "123456");
});

test("targets survive floating-point rounding, and empty targets are refused", () => {
  expect(targetsAddUp([33.3, 33.3, 33.4].map((targetAllocation) => ({ targetAllocation })))).toBe(true);
  expect(() => parseHolding({ symbol: "A", quantity: "1", targetAllocation: "" })).toThrow("between 0 and 100");
});
