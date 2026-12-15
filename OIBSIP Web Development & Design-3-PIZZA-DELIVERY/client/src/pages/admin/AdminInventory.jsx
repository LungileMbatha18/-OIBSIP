import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api.js';
import { inr } from '../../utils.js';

const LABELS = { base: 'Pizza bases', sauce: 'Sauces', cheese: 'Cheeses', veggie: 'Vegetables' };

function Row({ item, onSaved, onError }) {
  const [threshold, setThreshold] = useState(item.threshold);
  const [setTo, setSetTo] = useState('');
  const [add, setAdd] = useState('');
  const [busy, setBusy] = useState(false);

  const patch = async (body, reset) => {
    setBusy(true);
    try {
      const r = await api.patch(`/admin/inventory/${item.id}`, body);
      onSaved(r.data.item);
      reset?.();
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const num = (v) => (v === '' ? NaN : Number(v));

  return (
    <tr className={item.low ? 'low' : ''}>
      <td>
        <b>{item.name}</b>
        {!item.isActive && <span className="badge muted-badge">hidden</span>}
        <div className="muted small">{inr(item.price)}</div>
      </td>
      <td>
        <span className={`stock ${item.low ? 'bad' : 'good'}`}>{item.quantity}</span>
        {item.low && <span className="small bad"> ⚠ below {item.threshold}</span>}
      </td>
      <td>
        <div className="row tight">
          <input type="number" min="0" placeholder="Set to…" value={setTo} onChange={(e) => setSetTo(e.target.value)} aria-label={`Set ${item.name} stock`} />
          <button className="btn small" disabled={busy || Number.isNaN(num(setTo))} onClick={() => patch({ quantity: num(setTo) }, () => setSetTo(''))}>Set</button>
        </div>
      </td>
      <td>
        <div className="row tight">
          <input type="number" placeholder="+/- qty" value={add} onChange={(e) => setAdd(e.target.value)} aria-label={`Adjust ${item.name} stock`} />
          <button className="btn small ghost" disabled={busy || Number.isNaN(num(add)) || num(add) === 0} onClick={() => patch({ adjust: num(add) }, () => setAdd(''))}>Apply</button>
        </div>
      </td>
      <td>
        <div className="row tight">
          <input type="number" min="0" value={threshold} onChange={(e) => setThreshold(e.target.value)} aria-label={`${item.name} alert threshold`} />
          <button className="btn small ghost" disabled={busy || Number.isNaN(num(threshold)) || num(threshold) === item.threshold} onClick={() => patch({ threshold: num(threshold) })}>Save</button>
        </div>
      </td>
    </tr>
  );
}

export default function AdminInventory() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = useCallback(
    () => api.get('/admin/inventory').then((r) => setItems(r.data.items)).catch((e) => setError(errMsg(e))),
    []
  );
  useEffect(() => { load(); }, [load]);

  // Stock changes when orders are placed; refresh periodically so the dashboard stays current.
  useEffect(() => {
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const replace = (updated) => {
    setError('');
    setItems((cur) => cur.map((i) => (i.id === updated.id ? updated : i)));
  };

  const runCheck = async () => {
    setInfo('');
    try {
      const r = (await api.post('/admin/inventory/check-alerts')).data;
      setInfo(r.alerted ? `Alert email sent for: ${r.items.join(', ')}` : 'No new low-stock items to report.');
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const lowCount = items.filter((i) => i.low).length;

  return (
    <>
      <div className="row between wrap">
        <h1>Stock <em>room</em></h1>
        <button className="btn ghost" onClick={runCheck}>Run low-stock check now</button>
      </div>
      {error && <div className="alert error">{error}</div>}
      {info && <div className="alert ok">{info}</div>}
      {lowCount > 0 && <div className="alert warn">⚠ {lowCount} item{lowCount > 1 ? 's are' : ' is'} below the alert threshold.</div>}
      <p className="muted small">
        A scheduled job checks stock periodically and emails you once per shortage when an item drops below its threshold.
        Stock drops automatically as orders are paid.
      </p>

      {Object.keys(LABELS).map((cat) => (
        <section className="card" key={cat}>
          <h2>{LABELS[cat]}</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Item</th><th>In stock</th><th>Set exact amount</th><th>Restock / adjust</th><th>Alert below</th></tr>
              </thead>
              <tbody>
                {items.filter((i) => i.category === cat).map((i) => (
                  <Row key={i.id} item={i} onSaved={replace} onError={setError} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}
