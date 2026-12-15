const STEPS = ['Order Received', 'In Kitchen', 'Sent to Delivery'];

/** Three-step progress line driven by the order's current status. */
export default function StatusTracker({ status }) {
  if (status === 'Cancelled') return <div className="alert error">this order was cancelled.</div>;
  const current = Math.max(0, STEPS.indexOf(status));
  return (
    <ol className="tracker" aria-label={`Order status: ${status}`}>
      {STEPS.map((label, i) => (
        <li key={label} className={i < current ? 'done' : i === current ? 'active' : ''}>
          <span className="dot">{i < current ? '✓' : `0${i + 1}`}</span>
          <span className="lbl">{label.toLowerCase()}</span>
        </li>
      ))}
    </ol>
  );
}
