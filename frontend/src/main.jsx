import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { createAuth } from "./auth";
import { loadConfig } from "./config";
import "./App.css";

const root = createRoot(document.getElementById("root"));

try {
  const config = await loadConfig();
  root.render(
    <StrictMode>
      <App auth={createAuth(config)} apiUrl={config.apiUrl} />
    </StrictMode>,
  );
} catch (error) {
  root.render(<p className="warning-message">{error.message}</p>);
}
