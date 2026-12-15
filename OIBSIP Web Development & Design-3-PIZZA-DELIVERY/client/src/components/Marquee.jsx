const LINES = [
  'baked to order',
  'hand-stretched dough',
  'free delivery over ₹599',
  'pay securely with razorpay',
  'live order tracking',
  'about 40 minutes door to door',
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
