import { rupees, targetsAddUp, targetTotal } from "../portfolio";

function Item({ label, value, children }) {
  return (
    <div className="summary-item">
      <span className="summary-label">{label}</span>
      <strong className="summary-value">{value}</strong>
      {children}
    </div>
  );
}

export default function Summary({ holdings, analysis, unsaved }) {
  const analyzed = analysis.length > 0;
  const valid = targetsAddUp(holdings);
  const total = `${targetTotal(holdings).toFixed(2)}%`;
  const value = analysis.reduce((sum, item) => sum + item.currentValue, 0);
  const rate = analysis[0]?.usdInrRate;

  return (
    <section className="summary-card">
      <Item label="Total Holdings" value={holdings.length} />
      <div className="summary-divider" />
      <Item label="Target Allocation" value={total}>
        <span className={`status ${valid ? "valid" : "invalid"}`}>
          {valid ? "✓ Target allocation is valid" : `Target is ${total}`}
        </span>
      </Item>
      <div className="summary-divider" />
      <Item label="Analysis Status" value={analyzed ? "Completed" : "Not analyzed"}>
        <span className="summary-muted">{unsaved ? "Unsaved changes" : "Data is saved"}</span>
      </Item>
      <div className="summary-divider" />
      <Item label="Portfolio Value" value={analyzed ? rupees(value, 0) : "—"}>
        <span className="summary-muted">
          {analyzed ? `Live market valuation${rate ? ` · USD/INR: ₹${rate}` : ""}` : "Analyze to calculate"}
        </span>
      </Item>
    </section>
  );
}
