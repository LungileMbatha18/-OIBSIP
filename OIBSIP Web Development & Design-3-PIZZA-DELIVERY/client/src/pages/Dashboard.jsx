import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useOrderEvents } from '../socket.js';
import StatusTracker from '../components/StatusTracker.jsx';
import PizzaArt from '../components/PizzaArt.jsx';
import { inr, when } from '../utils.js';

export default function Dashboard() {
  const { user } = useAuth();
  const { add } = useCart();
  const location = useLocation();
  const [pizzas, setPizzas] = useState([]);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(
    location.state?.orderPlaced ? `payment received. order ${location.state.orderPlaced} is confirmed.` : ''
  );

  const loadOrders = useCallback(
    () => api.get('/orders/mine').then((r) => setOrders(r.data.orders)).catch((e) => setError(errMsg(e))),
    []
  );

  useEffect(() => {
    api.get('/menu/pizzas').then((r) => setPizzas(r.data.pizzas)).catch((e) => setError(errMsg(e)));
    loadOrders();
  }, [loadOrders]);

  // Live updates: admin changes a status -> it shows up here without a refresh.
  const upsert = (order) =>
    setOrders((cur) => (cur.some((o) => o.id === order.id) ? cur.map((o) => (o.id === order.id ? order : o)) : [order, ...cur]));
  useOrderEvents({ onCreated: upsert, onUpdated: upsert, onReconnect: loadOrders });

  // Safety net in case websockets are blocked: poll every 20s while something is in progress.
  useEffect(() => {
    const active = orders.some((o) => o.status !== 'Sent to Delivery' && o.status !== 'Cancelled');
    if (!active) return undefined;
    const t = setInterval(loadOrders, 20000);
    return () => clearInterval(t);
  }, [orders, loadOrders]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const addPizza = (p) => {
    add({ type: 'variety', pizzaId: p.id, label: p.name, qty: 1 });
    setToast(`${p.name.toLowerCase()} added to your bag`);
  };

  const heroPizza = pizzas.find((p) => p.available) || pizzas[0];

  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">hello {user.name.split(' ')[0].toLowerCase()} · baked to order</p>
          <h1>
            Quiet <em>dough,</em>
            <br />
            loud flavour.
          </h1>
          <p className="lede">Hand-stretched bases, slow sauces and nothing shouting. Pick a classic, or compose your own from scratch.</p>
          <div className="row">
            <a className="btn" href="#menu">Shop the menu</a>
            <Link className="link-arrow" to="/build">build your own →</Link>
          </div>
        </div>
        {heroPizza && <PizzaArt ingredients={heroPizza.ingredients} spin />}
      </section>

      {toast && <div className="alert ok">{toast}</div>}
      {error && <div className="alert error">{error}</div>}

      {orders.length > 0 && (
        <section>
          <h2>Your <em>orders</em> <span className="live">● live</span></h2>
          <div className="stack">
            {orders.map((o) => (
              <article className="card" key={o.id}>
                <div className="row between wrap">
                  <div>
                    <b>{o.orderNumber}</b> <span className="muted small">· {when(o.createdAt)}</span>
                  </div>
                  <b>{inr(o.total)}</b>
                </div>
                <p className="muted small">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</p>
                <StatusTracker status={o.status} />
              </article>
            ))}
          </div>
        </section>
      )}

      <section id="menu">
        <div className="row between wrap">
          <h2>The <em>edit</em></h2>
          <Link className="link-arrow" to="/build">build your own →</Link>
        </div>
        <div className="grid">
          {pizzas.map((p, i) => (
            <article className={`pizza ${p.available ? '' : 'soldout'}`} key={p.id}>
              <div className="plate">
                <PizzaArt ingredients={p.ingredients} />
                {!p.available ? <span className="tag">sold out</span> : i === 1 ? <span className="tag">best seller</span> : i === 0 ? <span className="tag">classic</span> : null}
                <button className="btn small quick" disabled={!p.available} onClick={() => addPizza(p)}>Quick add</button>
              </div>
              <div className="meta">
                <h3>{p.name}</h3>
                <b>{inr(p.price)}</b>
              </div>
              <p className="muted small">{p.ingredients.join(' · ').toLowerCase()}</p>
            </article>
          ))}
        </div>
        {pizzas.length > 0 && <p className="center" style={{ marginTop: 28 }}><Link className="link-arrow" to="/summary">view bag &amp; check out →</Link></p>}
      </section>
    </>
  );
}
