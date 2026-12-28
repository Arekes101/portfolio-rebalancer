import { ASSET_TYPES } from "../portfolio";

export default function TypeBadge({ type }) {
  const { label, badge } = ASSET_TYPES[type];
  return <span className={`type-badge ${badge}`}>{label}</span>;
}
