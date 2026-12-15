import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { inr, loadRazorpay } from '../utils.js';

export default function Summary() {
  const navigate = useNavigate();
  const cart = useCart();
  const [quote, setQuote] = useState(null);
  const [form, setForm] = useState({ address: '', phone: '' });
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Re-price on the server whenever the cart changes.
  useEffect(() => {
    if (!cart.lines.length) return setQuote(null);
    let cancelled = false;
    api
      .post('/orders/quote', { items: cart.toPayload() })
      .then((r) => !cancelled && (setQuote(r.data), setError('')))
      .catch((e) => !cancelled && setError(errMsg(e)));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.lines]);

  if (!cart.lines.length) {
    return (
      <div className="card center">
        <h1>Your bag is <em>empty</em></h1>
        <p><Link className="btn" to="/">Browse pizzas</Link> <Link className="btn ghost" to="/build">Build your own</Link></p>
      </div>
    );
  }

  const confirmPayment = async (orderId, rzp) => {
    const { data } = await api.post(`/orders/${orderId}/verify`, rzp);
    cart.clear();
    navigate('/', { state: { orderPlaced: data.order.orderNumber }, replace: true });
  };

  const pay = async (e) => {
    e.preventDefault();
    setError('');
    setPaying(true);
    try {
      const { data } = await api.post('/orders/checkout', { items: cart.toPayload(), ...form });
      const { razorpay: rz } = data;

      // --- Mock mode (server has no Razorpay keys): simulate the Success / Failure choice ---
      if (rz.mock) {
        if (window.confirm(`TEST MODE\nPay ${inr(rz.amount / 100)} for order ${data.orderNumber}?\n\nOK = simulate "Success", Cancel = simulate failure`)) {
          await confirmPayment(data.orderId, {
            razorpay_order_id: rz.orderId,
            razorpay_payment_id: `pay_mock_${Date.now()}`,
          });
        } else {
          setError('Payment cancelled. Your cart is still here.');
        }
        return setPaying(false);
      }

      // --- Real Razorpay checkout (test keys) ---
      if (!(await loadRazorpay())) throw new Error('Could not load Razorpay. Check your connection.');
      const checkout = new window.Razorpay({
        key: rz.keyId,
        amount: rz.amount,
        currency: rz.currency,
        order_id: rz.orderId,
        name: 'Slice Pizza',
        description: `Order ${data.orderNumber}`,
        prefill: { name: data.customer.name, email: data.customer.email, contact: data.customer.contact },
        theme: { color: '#d62828' },
        // Fires only when the user clicks "Success" in the test checkout.
        handler: async (resp) => {
          try {
            await confirmPayment(data.orderId, resp);
          } catch (err) {
            setError(errMsg(err, 'Payment went through but we could not confirm it. Contact support.'));
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      checkout.on('payment.failed', (r) => {
        setError(r.error?.description || 'Payment failed. You can try again.');
        setPaying(false);
      });
      checkout.open();
    } catch (err) {
      setError(err.response ? errMsg(err) : err.message);
      setPaying(false);
    }
  };

  const shortages = quote?.shortages || [];

  return (
    <>
      <h1>Your <em>bag</em></h1>
      {error && <div className="alert error">{error}</div>}
      {shortages.length > 0 && (
        <div className="alert error">Not enough stock for: {[...new Set(shortages)].join(', ')}. Please adjust your cart.</div>
      )}

      <div className="two-col">
        <section className="card">
          <h2>The <em>order</em></h2>
          {cart.lines.map((l, idx) => {
            const priced = quote?.lines?.[idx];
            return (
              <div className="line" key={l.key}>
                <div>
                  <b>{l.label}</b>
                  {l.detail && <div className="muted small">{l.detail}</div>}
                  {priced && <div className="muted small">{inr(priced.unitPrice)} each</div>}
                </div>
                <div className="row">
                  <select value={l.qty} onChange={(e) => cart.setQty(l.key, Number(e.target.value))} aria-label="Quantity">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n}>{n}</option>)}
                  </select>
                  <button className="btn ghost small" onClick={() => cart.remove(l.key)} aria-label={`Remove ${l.label}`}>✕</button>
                </div>
              </div>
            );
          })}
          <p><Link to="/">+ Add another pizza</Link> · <Link to="/build">+ Build another</Link></p>
        </section>

        <form className="card" onSubmit={pay}>
          <h2>Delivery <em>&amp; payment</em></h2>
          <label>Delivery address<textarea required minLength={10} rows={3} value={form.address} onChange={set('address')} placeholder="House no, street, area, city, PIN" /></label>
          <label>Phone<input required type="tel" value={form.phone} onChange={set('phone')} placeholder="+91 98765 43210" /></label>

          <dl className="totals">
            <dt>Subtotal</dt><dd>{quote ? inr(quote.subtotal) : '—'}</dd>
            <dt>GST (5%)</dt><dd>{quote ? inr(quote.tax) : '—'}</dd>
            <dt>Delivery</dt><dd>{quote ? inr(quote.deliveryFee) : '—'}</dd>
            <dt className="grand">Total</dt><dd className="grand">{quote ? inr(quote.total) : '—'}</dd>
          </dl>

          <button className="btn block" disabled={!quote || paying || shortages.length > 0}>
            {paying ? 'Opening payment…' : `Pay ${quote ? inr(quote.total) : ''} with Razorpay`}
          </button>
          <p className="muted small center">Test mode: use Razorpay's test card or click “Success” in the popup. No real money is charged.</p>
        </form>
      </div>
    </>
  );
}
