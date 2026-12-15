import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState({ status: token ? 'loading' : 'error', message: token ? '' : 'Missing verification token.' });
  const started = useRef(false); // StrictMode runs effects twice in dev; the token is single-use

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api
      .post('/auth/verify-email', { token })
      .then((r) => setState({ status: 'ok', message: r.data.message }))
      .catch((e) => setState({ status: 'error', message: errMsg(e) }));
  }, [token]);

  return (
    <div className="card auth center">
      {state.status === 'loading' && <h1>Verifying…</h1>}
      {state.status === 'ok' && (
        <>
          <h1>You're verified ✅</h1>
          <p>{state.message}</p>
          <Link className="btn" to="/login">Sign in</Link>
        </>
      )}
      {state.status === 'error' && (
        <>
          <h1>Couldn't verify</h1>
          <div className="alert error">{state.message}</div>
          <p>Try signing in — you can request a fresh link from there.</p>
          <Link className="btn" to="/login">Go to sign in</Link>
        </>
      )}
    </div>
  );
}
