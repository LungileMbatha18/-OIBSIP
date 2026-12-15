import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api.js';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [state, setState] = useState({ busy: false, error: '', done: false });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', done: false });
    try {
      await api.post('/auth/register', form);
      setState({ busy: false, error: '', done: true });
    } catch (err) {
      setState({ busy: false, error: errMsg(err), done: false });
    }
  };

  if (state.done) {
    return (
      <div className="card auth">
        <h1>Check your <em>inbox</em></h1>
        <p>
          We sent a verification link to <b>{form.email}</b>. Click it to activate your account, then{' '}
          <Link to="/login">sign in</Link>.
        </p>
        <p className="muted small">The link is valid for 24 hours.</p>
      </div>
    );
  }

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>Join the <em>table</em></h1>
      {state.error && <div className="alert error">{state.error}</div>}
      <label>Full name<input required minLength={2} value={form.name} onChange={set('name')} autoComplete="name" /></label>
      <label>Email<input required type="email" value={form.email} onChange={set('email')} autoComplete="email" /></label>
      <label>
        Password
        <input required type="password" minLength={8} value={form.password} onChange={set('password')} autoComplete="new-password" />
        <span className="muted small">At least 8 characters, with a letter and a number.</span>
      </label>
      <button className="btn" disabled={state.busy}>{state.busy ? 'Creating…' : 'Create account'}</button>
      <p className="muted center">Already registered? <Link to="/login">Sign in</Link></p>
    </form>
  );
}
