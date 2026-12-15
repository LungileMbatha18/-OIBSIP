import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState({ busy: false, error: '', done: false });

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) return setState({ busy: false, error: 'Passwords do not match', done: false });
    setState({ busy: true, error: '', done: false });
    try {
      await api.post('/auth/reset-password', { token, password });
      setState({ busy: false, error: '', done: true });
    } catch (err) {
      setState({ busy: false, error: errMsg(err), done: false });
    }
  };

  if (!token) return <div className="card auth"><div className="alert error">This reset link is missing its token.</div></div>;

  if (state.done) {
    return (
      <div className="card auth center">
        <h1>Password updated 🔐</h1>
        <Link className="btn" to="/login">Sign in</Link>
      </div>
    );
  }

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>New <em>password</em></h1>
      {state.error && <div className="alert error">{state.error}</div>}
      <label>New password<input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></label>
      <label>Confirm password<input required type="password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></label>
      <button className="btn" disabled={state.busy}>{state.busy ? 'Saving…' : 'Update password'}</button>
    </form>
  );
}
