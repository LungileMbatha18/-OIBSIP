import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errMsg } from '../../api.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AdminLogin() {
  const { adminLogin } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [state, setState] = useState({ busy: false, error: '' });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await adminLogin(form.email, form.password);
      navigate('/admin/inventory', { replace: true });
    } catch (err) {
      setState({ busy: false, error: errMsg(err) });
    }
  };

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>Kitchen <em>sign in</em></h1>
      <p className="muted">Staff only. Customer accounts can't sign in here.</p>
      {state.error && <div className="alert error">{state.error}</div>}
      <label>Email<input required type="email" value={form.email} onChange={set('email')} autoComplete="username" /></label>
      <label>Password<input required type="password" value={form.password} onChange={set('password')} autoComplete="current-password" /></label>
      <button className="btn" disabled={state.busy}>{state.busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}
