import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ busy: false, error: '', message: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', message: '' });
    try {
      const r = await api.post('/auth/forgot-password', { email });
      setState({ busy: false, error: '', message: r.data.message });
    } catch (err) {
      setState({ busy: false, error: errMsg(err), message: '' });
    }
  };

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>Forgot <em>password?</em></h1>
      <p className="muted">Enter your email and we'll send you a link to choose a new password.</p>
      {state.error && <div className="alert error">{state.error}</div>}
      {state.message && <div className="alert ok">{state.message}</div>}
      <label>Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <button className="btn" disabled={state.busy}>{state.busy ? 'Sending…' : 'Send reset link'}</button>
      <p className="center"><Link to="/login">Back to sign in</Link></p>
    </form>
  );
}
