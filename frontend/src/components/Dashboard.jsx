import { useEffect, useState } from "react";
import { holdingKey, parseHolding } from "../portfolio";
import AddHolding from "./AddHolding";
import Analysis from "./Analysis";
import EmailAlerts from "./EmailAlerts";
import Holdings from "./Holdings";
import Summary from "./Summary";

export default function Dashboard({ api, email, onSignOut }) {
  const [portfolio, setPortfolio] = useState(null);
  const [holdings, setHoldings] = useState([]);
  const [analysis, setAnalysis] = useState([]);
  const [unsaved, setUnsaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  /** Runs an action, blocks the buttons meanwhile and shows how it went. */
  async function run(action, success) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      if (success) {
        setNotice({ text: success });
      }
    } catch (error) {
      setNotice({ text: error.message, failed: true });
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    api.openPortfolio().then(
      (opened) => {
        setPortfolio(opened);
        setHoldings(opened.holdings);
      },
      (error) => setNotice({ text: error.message, failed: true }),
    );
  }, [api]);

  /** Changes stay in the browser until they are saved. */
  function change(updated) {
    setHoldings(updated);
    setAnalysis([]);
    setUnsaved(true);
  }

  function add(form) {
    const holding = parseHolding(form);
    if (holdings.some((existing) => holdingKey(existing) === holdingKey(holding))) {
      throw new Error(`${holding.symbol} is already in your portfolio.`);
    }
    change([...holdings, holding]);
  }

  const save = () =>
    run(async () => {
      const saved = await api.saveHoldings(holdings.map(parseHolding));
      setHoldings(saved.holdings);
      setUnsaved(false);
    }, "Changes saved.");

  const analyze = () => run(async () => setAnalysis((await api.analyze()).analysis));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">PR</div>
          <div>
            <strong>Portfolio</strong>
            <strong>Rebalancer</strong>
          </div>
        </div>
        <nav>
          <a className="nav-item active" href="#holdings">
            <span aria-hidden="true">▦</span> Portfolio
          </a>
          <a className="nav-item" href="#analysis">
            <span aria-hidden="true">◫</span> Analysis
          </a>
        </nav>
      </aside>

      <main className="main-content">
        <div className="topbar">
          <div className="topbar-user">
            <span>{email}</span>
            <div className="avatar" aria-hidden="true">
              {email.charAt(0).toUpperCase()}
            </div>
            <button type="button" className="logout-button" onClick={onSignOut}>
              Logout
            </button>
          </div>
        </div>

        <section className="page-header">
          <h1>{portfolio?.name ?? "My Portfolio"}</h1>
          <p>Manage your holdings and analyze your portfolio.</p>
        </section>

        <div role="status">
          {notice && <p className={notice.failed ? "warning-message" : "info-message"}>{notice.text}</p>}
        </div>

        {portfolio && (
          <>
            <Summary holdings={holdings} analysis={analysis} unsaved={unsaved} />
            <Holdings holdings={holdings} canSave={unsaved && !busy} onChange={change} onSave={save} />
            <AddHolding onAdd={add} />
            <EmailAlerts api={api} busy={busy} run={run} />
            <Analysis holdings={holdings} analysis={analysis} unsaved={unsaved} busy={busy} onAnalyze={analyze} />
          </>
        )}

        <footer className="app-footer">
          <span>Suggestions are for information only and are not financial advice.</span>
          <span>Portfolio Rebalancer</span>
        </footer>
      </main>
    </div>
  );
}
