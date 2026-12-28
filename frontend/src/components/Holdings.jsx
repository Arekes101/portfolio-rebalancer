import { holdingKey, targetsAddUp, targetTotal } from "../portfolio";
import Panel from "./Panel";
import TypeBadge from "./TypeBadge";

export default function Holdings({ holdings, canSave, onChange, onSave }) {
  const valid = targetsAddUp(holdings);
  const update = (index, field, value) =>
    onChange(holdings.map((holding, i) => (i === index ? { ...holding, [field]: value } : holding)));

  function remove(index) {
    if (window.confirm(`Remove ${holdings[index].symbol} from your portfolio?`)) {
      onChange(holdings.filter((_, i) => i !== index));
    }
  }

  return (
    <Panel
      id="holdings"
      icon="▱"
      title="My Holdings"
      text="Add, edit or remove your investments, then save your changes."
      action={
        <button type="button" className="primary-action" onClick={onSave} disabled={!canSave}>
          Save Changes
        </button>
      }
    >
      <div className="table-wrapper">
        <table className="professional-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Symbol</th>
              <th>Type</th>
              <th>Quantity</th>
              <th>Target Allocation (%)</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {holdings.length === 0 && (
              <tr>
                <td colSpan="6" className="empty-state">
                  No holdings yet. Add your first investment below.
                </td>
              </tr>
            )}
            {holdings.map((holding, index) => (
              <tr key={holdingKey(holding)}>
                <td>{index + 1}</td>
                <td>
                  <strong>{holding.symbol}</strong>
                </td>
                <td>
                  <TypeBadge type={holding.assetType} />
                </td>
                <td>
                  <input
                    className="table-input"
                    type="number"
                    min="0"
                    step="any"
                    aria-label={`Quantity of ${holding.symbol}`}
                    value={holding.quantity}
                    onChange={(event) => update(index, "quantity", event.target.value)}
                  />
                </td>
                <td>
                  <div className="percentage-input">
                    <input
                      className="table-input"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      aria-label={`Target allocation of ${holding.symbol} in percent`}
                      value={holding.targetAllocation}
                      onChange={(event) => update(index, "targetAllocation", event.target.value)}
                    />
                    <span>%</span>
                  </div>
                </td>
                <td>
                  <button
                    type="button"
                    className="delete-button"
                    aria-label={`Remove ${holding.symbol}`}
                    onClick={() => remove(index)}
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="holdings-footer">
        <div>
          <span className="target-total-label">Total Target Allocation</span>
          <strong className={`target-total ${valid ? "valid-text" : "invalid-text"}`}>
            {targetTotal(holdings).toFixed(2)}%
          </strong>
          <span className={`allocation-note ${valid ? "valid-note" : ""}`}>
            {valid ? "✓ Ready to analyze" : "Must equal 100% to analyze"}
          </span>
        </div>
      </div>
    </Panel>
  );
}
