/** Loads the API address and sign-in settings. Terraform writes this file when it deploys the site. */
export async function loadConfig() {
  const response = await fetch("/config.json");
  const config = response.ok ? await response.json().catch(() => null) : null;
  if (!config?.apiUrl || !config.userPoolId || !config.clientId) {
    throw new Error("config.json is missing or incomplete. See the README.");
  }
  return { ...config, apiUrl: config.apiUrl.replace(/\/$/, "") };
}
