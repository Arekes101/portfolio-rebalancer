import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // The Cognito library expects Node's name for the global object.
  define: { global: "globalThis" },
  test: { environment: "jsdom" },
});
