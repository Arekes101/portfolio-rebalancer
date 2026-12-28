const PORTFOLIO = "/portfolio/default";

/** Calls the API as the signed-in user. onSignedOut runs when the session is no longer valid. */
export function createApi(apiUrl, getToken, onSignedOut) {
  async function call(method, path, body) {
    const token = await getToken();
    let response;
    try {
      response = await fetch(apiUrl + path, {
        method,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new Error("The server cannot be reached. Try again in a moment.");
    }
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      onSignedOut();
    }
    if (!response.ok) {
      throw new Error(data.message ?? "Something went wrong. Try again.");
    }
    return data;
  }

  return {
    /** Creates the portfolio on the first visit and returns the existing one after that. */
    openPortfolio: () => call("POST", "/portfolio", { name: "My Portfolio" }),
    saveHoldings: (holdings) => call("PUT", `${PORTFOLIO}/holdings`, { holdings }),
    analyze: () => call("POST", `${PORTFOLIO}/analyze`),
    getSettings: () => call("GET", `${PORTFOLIO}/settings`),
    saveSettings: (settings) => call("PUT", `${PORTFOLIO}/settings`, settings),
    sendTestEmail: () => call("POST", `${PORTFOLIO}/settings/test-email`),
  };
}
