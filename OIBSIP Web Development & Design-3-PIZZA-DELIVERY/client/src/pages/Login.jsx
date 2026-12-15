import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [state, setState] = useState({ busy: false, error: '', unverified: false, info: '' });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', unverified: false, info: '' });
    try {
      await login(form.email, form.password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setState({
        busy: false,
        error: errMsg(err),
        unverified: err.response?.data?.code === 'EMAIL_NOT_VERIFIED',
        info: '',
      });
    }
  };

  const resend = async () => {
    await api.post('/auth/resend-verification', { email: form.email }).catch(() => {});
    setState((s) => ({ ...s, info: 'Verification email sent (if the account needs it).' }));
  };

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>Welcome <em>back</em></h1>
      {state.error && (
        <div className="alert error">
          {state.error}
          {state.unverified && (
            <> — <button type="button" className="link" onClick={resend}>resend verification email</button></>
          )}
        </div>
      )}
      {state.info && <div className="alert ok">{state.info}</div>}
      <label>Email<input required type="email" value={form.email} onChange={set('email')} autoComplete="email" /></label>
      <label>Password<input required type="password" value={form.password} onChange={set('password')} autoComplete="current-password" /></label>
      <button className="btn" disabled={state.busy}>{state.busy ? 'Signing in…' : 'Sign in'}</button>
      <p className="center"><Link to="/forgot-password">Forgot your password?</Link></p>
      <p className="muted center">New here? <Link to="/register">Create an account</Link></p>
    </form>
  );
}
