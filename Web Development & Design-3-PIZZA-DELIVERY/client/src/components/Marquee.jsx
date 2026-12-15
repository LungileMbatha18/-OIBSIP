const LINES = [
  'wood-fired daily',
  'hand-stretched dough',
  'free delivery over ₹599',
  'buon appetito',
  'pay securely with razorpay',
  'live order tracking',
];

/** Slow ticker above the nav. The list is rendered twice so the loop is seamless. */
export default function Marquee() {
  const row = LINES.map((l) => (
    <span key={l}>
      {l} <i>✦</i>
    </span>
  ));
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        <div>{row}</div>
        <div>{row}</div>
      </div>
    </div>
  );
}
