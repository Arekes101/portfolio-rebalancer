/** A titled section of the dashboard, with an optional button in its header. */
export default function Panel({ id, icon, title, text, action, children }) {
  return (
    <section className="panel" id={id}>
      <div className="panel-header">
        <div className="section-title-row">
          <span className="section-icon" aria-hidden="true">
            {icon}
          </span>
          <div>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
