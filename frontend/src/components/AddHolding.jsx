import { useState } from "react";
import { ASSET_TYPES } from "../portfolio";
import Panel from "./Panel";

const EMPTY = { symbol: "", assetType: "INDIAN_STOCK", quantity: "", targetAllocation: "" };

export default function AddHolding({ onAdd }) {
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState("");
  const field = (name) => ({
    id: name,
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });

  function submit(event) {
    event.preventDefault();
    try {
      onAdd(form);
      setForm({ ...EMPTY, assetType: form.assetType });
      setMessage("");
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <Panel icon="+" title="Add New Holding" text="Add an investment to your portfolio.">
      <form className="add-form" onSubmit={submit} noValidate>
        <div className="form-field">
          <label htmlFor="symbol">Symbol</label>
          <input {...field("symbol")} placeholder="e.g. RELIANCE" maxLength="20" />
        </div>
        <div className="form-field">
          <label htmlFor="assetType">Asset Type</label>
          <select {...field("assetType")}>
            {Object.entries(ASSET_TYPES).map(([type, { label }]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="quantity">Quantity</label>
          <input {...field("quantity")} type="number" min="0" step="any" placeholder="e.g. 10" />
        </div>
        <div className="form-field">
          <label htmlFor="targetAllocation">Target Allocation (%)</label>
          <input {...field("targetAllocation")} type="number" min="0" max="100" step="0.01" placeholder="e.g. 20" />
        </div>
        <button className="primary-action add-button">Add Holding</button>
      </form>
      {message && (
        <p className="warning-message" role="alert">
          {message}
        </p>
      )}
    </Panel>
  );
}
