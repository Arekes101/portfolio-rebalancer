import { useEffect, useState } from "react";
import Panel from "./Panel";

const HOURS = Array.from({ length: 13 }, (_, index) => index + 8);

export default function EmailAlerts({ api, busy, run }) {
  const [settings, setSettings] = useState({ emailAlertsEnabled: true, alertTime: "12:00" });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api.getSettings().then(
      ({ emailAlertsEnabled, alertTime }) => {
        setSettings({ emailAlertsEnabled, alertTime });
        setLoaded(true);
      },
      (error) => console.error("Failed to load the email settings:", error),
    );
  }, [api]);

  return (
    <Panel icon="✉" title="Email Alerts" text="Control when your portfolio sends rebalancing notifications.">
      <div className="email-settings">
        <div className="email-setting-row">
          <div>
            <strong>Daily Portfolio Alerts</strong>
            <p>Receive an email when your portfolio requires rebalancing.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.emailAlertsEnabled}
            aria-label="Daily Portfolio Alerts"
            className={settings.emailAlertsEnabled ? "toggle enabled" : "toggle"}
            disabled={!loaded}
            onClick={() => setSettings({ ...settings, emailAlertsEnabled: !settings.emailAlertsEnabled })}
          >
            <span />
            {settings.emailAlertsEnabled ? "ON" : "OFF"}
          </button>
        </div>
        <div className="email-setting-divider" />
        <div className="email-setting-row">
          <div>
            <strong>Alert Time</strong>
            <p>Daily check time in India Standard Time.</p>
          </div>
          <select
            className="alert-time-select"
            aria-label="Alert Time"
            disabled={!loaded}
            value={settings.alertTime}
            onChange={(event) => setSettings({ ...settings, alertTime: event.target.value })}
          >
            {HOURS.map((hour) => (
              <option key={hour} value={`${String(hour).padStart(2, "0")}:00`}>
                {hour > 12 ? hour - 12 : hour}:00 {hour < 12 ? "AM" : "PM"}
              </option>
            ))}
          </select>
        </div>
        <div className="email-info">
          <span aria-hidden="true">✓</span>
          <div>
            Emails are sent only when <strong>INCREASE</strong> or <strong>REDUCE</strong> is detected.
          </div>
        </div>
        <div className="email-actions">
          <button
            type="button"
            className="secondary-action"
            disabled={busy}
            onClick={() => run(api.sendTestEmail, "Test email sent. Check your inbox.")}
          >
            Send Test Email
          </button>
          <button
            type="button"
            className="primary-action"
            disabled={busy || !loaded}
            onClick={() => run(() => api.saveSettings(settings), "Email settings saved.")}
          >
            Save Email Settings
          </button>
        </div>
      </div>
    </Panel>
  );
}
