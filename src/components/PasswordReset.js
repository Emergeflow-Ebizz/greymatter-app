import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api';
import { errorMessage } from '../api/client';
import { PASSWORD_MAX, PASSWORD_RULE, passwordProblem } from '../lib/password';
import '../styles/app.css';

// The token from the emailed link, which is /reset-password#token=<token>. It sits in the
// fragment so it never reaches a server log or a Referer header.
export function tokenFromHash(hash) {
  return new URLSearchParams((hash || '').replace(/^#/, '')).get('token') || '';
}

// Public: asks for the account's email and always gives the same answer, so the page can't
// be used to find out who has an account.
export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await authApi.requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(errorMessage(err, 'The link could not be sent'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <img src="/assets/greymatter-mark.png" alt="GreyMatter" className="auth-logo" />
        <span className="kicker kicker-brand" style={{ fontSize: 11, marginBottom: 8 }}>Reset your password</span>
        <h1 className="auth-title">Forgot password?</h1>
        {sent ? (
          <div className="banner" role="status" style={{ margin: '20px 0 14px' }}>
            If an account exists for that email, we sent a link. It lets you choose a new password.
          </div>
        ) : (
          <>
            <p className="auth-sub">Enter your sign-in email and we will email you a link to choose a new password.</p>
            <label className="label" htmlFor="email">Email</label>
            <input
              id="email"
              className="input auth-input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ananya.mehta@clinic.in"
              autoFocus
              required
            />
            {error && <div className="banner banner-error" style={{ marginBottom: 14 }}>{error}</div>}
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy || !email.trim()}>
              {busy ? 'Sending…' : 'Send reset link'}
            </button>
          </>
        )}
        <Link to="/login" className="btn btn-ghost btn-block">Back to sign in</Link>
      </form>
    </div>
  );
}

// Public: the page behind the emailed link. A new password (twice), then on to sign-in.
export function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => tokenFromHash(location.hash));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // The token is held in state; take it out of the address bar and the browser history.
  useEffect(() => {
    if (location.hash) navigate(location.pathname, { replace: true });
  }, [location.hash, location.pathname, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError('The two passwords don\'t match.');
    setBusy(true);
    setError('');
    try {
      await authApi.confirmPasswordReset(token, password);
      navigate('/login', { replace: true, state: { notice: 'Password updated. Sign in with your new password.' } });
    } catch (err) {
      setError(err?.response?.status === 400
        ? 'This reset link is invalid or has expired. Ask for a new one.'
        : errorMessage(err, 'The password could not be changed'));
      setBusy(false);
    }
    return undefined;
  };

  if (!token) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <img src="/assets/greymatter-mark.png" alt="GreyMatter" className="auth-logo" />
          <h1 className="auth-title">This reset link isn&apos;t valid</h1>
          <p className="auth-sub">Open the whole link from the email, or ask for a new one.</p>
          <Link to="/forgot-password" className="btn btn-primary btn-block btn-lg">Ask for a new link</Link>
          <Link to="/login" className="btn btn-ghost btn-block">Back to sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <img src="/assets/greymatter-mark.png" alt="GreyMatter" className="auth-logo" />
        <span className="kicker kicker-brand" style={{ fontSize: 11, marginBottom: 8 }}>Reset your password</span>
        <h1 className="auth-title">Choose a new password</h1>
        <p className="auth-sub">{PASSWORD_RULE}</p>

        <label className="label" htmlFor="new-password">New password</label>
        <input id="new-password" className="input auth-input" type="password" autoComplete="new-password"
          maxLength={PASSWORD_MAX} value={password} onChange={(e) => setPassword(e.target.value)} autoFocus required />
        <label className="label" htmlFor="confirm-password">Confirm new password</label>
        <input id="confirm-password" className="input auth-input" type="password" autoComplete="new-password"
          maxLength={PASSWORD_MAX} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />

        {error && <div className="banner banner-error" style={{ marginBottom: 14 }}>{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy || !password || !confirm}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
        <Link to="/login" className="btn btn-ghost btn-block">Back to sign in</Link>
      </form>
    </div>
  );
}
