import { holdingKey, rupees, targetsAddUp } from "../portfolio";
import Panel from "./Panel";
import TypeBadge from "./TypeBadge";

const COLUMNS = [
  "#",
  "Asset",
  "Type",
  "Quantity",
  "Current Price",
  "Current Value",
  "Current %",
  "Target %",
  "Deviation",
  "Action",
  "Suggested Amount",
];

export default function Analysis({ holdings, analysis, unsaved, busy, onAnalyze }) {
  const valid = targetsAddUp(holdings);
  return (
    <Panel
      id="analysis"
      icon="▥"
      title="Portfolio Analysis"
      text="Live valuation and rebalancing recommendations based on current market prices."
      action={
        <button type="button" className="primary-action" onClick={onAnalyze} disabled={busy || unsaved || !valid}>
          Analyze Portfolio
        </button>
      }
    >
      {unsaved && <div className="info-message">Save your changes before analyzing the portfolio.</div>}
      {!unsaved && holdings.length > 0 && !valid && (
        <div className="warning-message">Target allocation must equal 100% before analysis.</div>
      )}
      {analysis.length === 0 ? (
        <div className="analysis-empty">
          <div className="analysis-empty-icon" aria-hidden="true">
            ▥
          </div>
          <h3>No analysis yet</h3>
          <p>Save your holdings with a 100% target allocation, then analyze your portfolio.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="professional-table analysis-table">
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {analysis.map((item, index) => (
                <tr key={holdingKey(item)}>
                  <td>{index + 1}</td>
                  <td>
                    <strong>{item.symbol}</strong>
                  </td>
                  <td>
                    <TypeBadge type={item.assetType} />
                  </td>
                  <td>{item.quantity}</td>
                  <td>{rupees(item.currentPrice)}</td>
                  <td>{rupees(item.currentValue)}</td>
                  <td>{item.currentAllocation}%</td>
                  <td>{item.targetAllocation}%</td>
                  <td>
                    <span className={item.action === "HOLD" ? "deviation-ok" : "deviation-alert"}>
                      {item.deviation > 0 ? "+" : ""}
                      {item.deviation}%
                    </span>
                  </td>
                  <td>
                    <span className={`action-badge ${item.action.toLowerCase()}`}>{item.action}</span>
                  </td>
                  <td>{rupees(item.suggestedAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
