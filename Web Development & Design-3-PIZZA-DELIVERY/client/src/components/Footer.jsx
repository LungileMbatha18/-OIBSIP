export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <div className="wordmark"><b>Slice</b><small>pizzeria · forno a legna</small></div>
          <p className="grazie">grazie, and buon appetito!</p>
        </div>
        <div>
          <h4>open</h4>
          <p className="small">daily, 11:00 – 23:00</p>
        </div>
        <div>
          <h4>pay</h4>
          <p className="small">cards, UPI and netbanking via Razorpay</p>
        </div>
        <div>
          <h4>the small print</h4>
          <p className="small">prices include 5% GST. delivery ₹40.</p>
        </div>
      </div>
    </footer>
  );
}
