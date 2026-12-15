import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api.js';
import { useOrderEvents } from '../../socket.js';
import { inr, when } from '../../utils.js';

const FLOW = ['Order Received', 'In Kitchen', 'Sent to Delivery'];
const FILTERS = ['All', ...FLOW, 'Cancelled'];

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('All');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    () => api.get('/admin/orders').then((r) => setOrders(r.data.orders)).catch((e) => setError(errMsg(e))),
    []
  );
  useEffect(() => { load(); }, [load]);

  const upsert = (o) => setOrders((cur) => (cur.some((x) => x.id === o.id) ? cur.map((x) => (x.id === o.id ? o : x)) : [o, ...cur]));
  useOrderEvents({ onCreated: upsert, onUpdated: upsert, onReconnect: load });

  const setStatus = async (order, status) => {
    setBusyId(order.id);
    setError('');
    try {
      const r = await api.patch(`/admin/orders/${order.id}/status`, { status });
      upsert(r.data.order);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusyId(null);
    }
  };

  const visible = orders.filter((o) => filter === 'All' || o.status === filter);

  return (
    <>
      <div className="row between wrap">
        <h1>Kitchen <em>tickets</em> <span className="live">● live</span></h1>
        <div className="chips">
          {FILTERS.map((f) => (
            <button key={f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
              {f}{f !== 'All' && <span className="pill">{orders.filter((o) => o.status === f).length}</span>}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="alert error">{error}</div>}
      {visible.length === 0 && <div className="card center muted">No orders here yet.</div>}

      <div className="stack">
        {visible.map((o) => (
          <article className="card ticket" key={o.id}>
            <div className="row between wrap">
              <div>
                <b>{o.orderNumber}</b> <span className="muted small">· {when(o.createdAt)}</span>
                <div className="muted small">{o.customer?.name} · {o.customer?.email} · {o.phone}</div>
              </div>
              <div className="right">
                <b>{inr(o.total)}</b>
                <div><span className={`status s-${o.status.replace(/\s+/g, '-').toLowerCase()}`}>{o.status}</span></div>
              </div>
            </div>
            <ul className="items">
              {o.items.map((i, idx) => (
                <li key={idx}><b>{i.qty}× {i.name}</b> <span className="muted small">{i.ingredients.join(', ')}</span></li>
              ))}
            </ul>
            <p className="small muted">📍 {o.address}</p>
            {o.status !== 'Cancelled' && (
              <div className="row wrap">
                <span className="muted small">Move to:</span>
                {FLOW.map((s) => (
                  <button
                    key={s}
                    className={`btn small ${o.status === s ? '' : 'ghost'}`}
                    disabled={busyId === o.id || o.status === s}
                    onClick={() => setStatus(o, s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
