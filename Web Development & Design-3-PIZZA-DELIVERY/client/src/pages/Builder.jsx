import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import PizzaArt from '../components/PizzaArt.jsx';
import { inr } from '../utils.js';

const STEPS = [
  { key: 'base', title: 'primo: the base', hint: 'pick one of five' },
  { key: 'sauce', title: 'secondo: the sauce', hint: 'pick one of five' },
  { key: 'cheese', title: 'terzo: the cheese', hint: 'pick one' },
  { key: 'veggie', title: 'contorno: the veg', hint: 'as many as you like, or none' },
];

export default function Builder() {
  const navigate = useNavigate();
  const { add } = useCart();
  const [options, setOptions] = useState(null);
  const [error, setError] = useState('');
  const [step, setStep] = useState(0);
  const [pick, setPick] = useState({ base: null, sauce: null, cheese: null, veggies: [] });
  const [qty, setQty] = useState(1);

  useEffect(() => {
    api.get('/menu/ingredients').then((r) => setOptions(r.data)).catch((e) => setError(errMsg(e)));
  }, []);

  const byId = useMemo(() => {
    const m = new Map();
    if (options) Object.values(options).flat().forEach((i) => m.set(i.id, i));
    return m;
  }, [options]);

  const current = STEPS[step];
  const isVeggie = current.key === 'veggie';
  const canNext = isVeggie || !!pick[current.key];

  const chosen = [pick.base, pick.sauce, pick.cheese, ...pick.veggies].filter(Boolean).map((id) => byId.get(id));
  const unit = chosen.reduce((s, i) => s + (i?.price || 0), 0);

  const choose = (item) => {
    if (!item.available) return;
    if (isVeggie) {
      setPick((p) => ({
        ...p,
        veggies: p.veggies.includes(item.id) ? p.veggies.filter((v) => v !== item.id) : [...p.veggies, item.id],
      }));
    } else {
      setPick((p) => ({ ...p, [current.key]: item.id }));
    }
  };

  const finish = () => {
    add({
      type: 'custom',
      base: pick.base,
      sauce: pick.sauce,
      cheese: pick.cheese,
      veggies: pick.veggies,
      label: 'Custom pizza',
      detail: chosen.map((i) => i.name).join(' · '),
      qty,
    });
    navigate('/summary');
  };

  if (error) return <div className="alert error">{error}</div>;
  if (!options) return <p className="muted">loading ingredients…</p>;

  return (
    <>
      <p className="eyebrow">chef's table</p>
      <h1>Build <em>your own</em></h1>

      <div className="builder">
        <div>
          <ol className="stepper">
            {STEPS.map((s, i) => (
              <li key={s.key} className={i === step ? 'active' : i < step ? 'done' : ''}>
                <span>0{i + 1}</span>{s.key === 'veggie' ? 'veg' : s.key}
              </li>
            ))}
          </ol>

          <h2><em>{current.title.split(': ')[0]}</em> {current.title.split(': ')[1]}</h2>
          <p className="muted">{current.hint}</p>

          <div className="grid options">
            {options[current.key].map((item) => {
              const on = isVeggie ? pick.veggies.includes(item.id) : pick[current.key] === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`option ${on ? 'on' : ''}`}
                  disabled={!item.available}
                  onClick={() => choose(item)}
                  aria-pressed={on}
                >
                  <b>{item.name}</b>
                  {item.description && <span className="muted small">{item.description}</span>}
                  <span className="price">{item.available ? `+${inr(item.price)}` : 'out of stock'}</span>
                </button>
              );
            })}
          </div>

          {step === STEPS.length - 1 && (
            <div className="review">
              <label className="inline">
                Quantity
                <select value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
                </select>
              </label>
            </div>
          )}

          <div className="row between wrap sticky-bar">
            <button className="btn ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</button>
            {step < STEPS.length - 1 ? (
              <button className="btn" disabled={!canNext} onClick={() => setStep((s) => s + 1)}>Next →</button>
            ) : (
              <button className="btn" onClick={finish}>Add to order →</button>
            )}
          </div>
        </div>

        {/* Live preview: the illustration updates with every pick */}
        <aside className="stage">
          <div className="board"><PizzaArt ingredients={chosen.map((i) => i.name)} /></div>
          <h3>{chosen.length ? inr(unit) : 'la tua pizza'}</h3>
          <p className="chosen">{chosen.length ? chosen.map((i) => i.name.toLowerCase()).join(' · ') : 'start with a base, chef'}</p>
        </aside>
      </div>
    </>
  );
}
