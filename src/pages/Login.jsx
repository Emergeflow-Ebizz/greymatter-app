import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/client';
import { MOCK } from '../api';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSignIn = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email.trim(), password);
      navigate(location.state?.from || '/users', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Sign in failed'));
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSignIn}>
        <img src="/assets/emergeflow-mark.png" alt="EmergeFlow" className="auth-logo" />
        <span className="kicker kicker-brand" style={{ fontSize: 11, marginBottom: 8 }}>Admin portal</span>
        <h1 className="auth-title">MedScribe Admin</h1>
        <p className="auth-sub">Manage doctor accounts and monitor AI usage across MedScribe.</p>

        <label className="label" htmlFor="email">Email</label>
        <input
          id="email"
          className="input auth-input"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@medscribe.in"
          required
        />
        <label className="label" htmlFor="password">Password</label>
        <input
          id="password"
          className="input auth-input"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          required
        />

        {MOCK && <div className="banner banner-warn" style={{ marginBottom: 14 }}>Mock mode: any email and password signs in.</div>}
        {error && <div className="banner banner-error" style={{ marginBottom: 14 }}>{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="fine center mt-16">Only accounts with admin access can sign in here.</p>
      </form>
    </div>
  );
}
