import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api';
import { errorMessage } from '../api/client';
import '../styles/app.css';

// The 6-digit code emailed for `challenge`: a two-factor sign-in's second step, and (with
// the sign-up texts and calls) a new account's email verification.
export function CodeStep({
  challenge, onVerified, onBack, verify: verifyCode, resend: resendCode,
  kicker = 'Two-factor authentication', minutes = 5, codeLabel = 'Sign-in code', submitLabel = 'Verify and sign in',
  backLabel = 'Use a different account',
}) {
  const { verifyLogin } = useAuth();
  const checkCode = verifyCode || verifyLogin;
  const sendAgain = resendCode || authApi.resendLoginCode;
  const [code, setCode] = useState('');
  const [hint, setHint] = useState(challenge.email_hint);
  const [wait, setWait] = useState(challenge.resend_after);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  // A locked or finished challenge can't be retried - only a fresh sign-in helps.
  const isFinal = (err) => ['challenge_invalid', 'too_many_attempts', 'too_many_codes'].includes(err?.response?.data?.code);

  const verify = async (e) => {
    e.preventDefault();
    setBusy('verify');
    setError('');
    setInfo('');
    try {
      await checkCode(challenge.challenge_id, code);
      onVerified();
    } catch (err) {
      setError(errorMessage(err, 'That code could not be checked'));
      setCode('');
      setBusy(null);
      if (isFinal(err)) onBack(errorMessage(err));
    }
  };

  const resend = async () => {
    setBusy('resend');
    setError('');
    try {
      const res = await sendAgain(challenge.challenge_id);
      setHint(res.email_hint);
      setWait(res.resend_after);
      setCode('');
      setInfo(`A new code was sent to ${res.email_hint}.`);
    } catch (err) {
      setError(errorMessage(err));
      const retry = err?.response?.data?.retry_after;
      if (retry) setWait(retry);
      if (isFinal(err)) onBack(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <form className="auth-card" onSubmit={verify}>
      <img src="/assets/docore-mark.png" alt="DoCore" className="auth-logo" />
      <span className="kicker kicker-brand" style={{ fontSize: 11, marginBottom: 8 }}>{kicker}</span>
      <h1 className="auth-title">Check your email</h1>
      <p className="auth-sub">Enter the 6-digit code we sent to {hint}. It expires in {minutes} minutes.</p>

      <label className="label" htmlFor="otp">{codeLabel}</label>
      <input
        id="otp"
        className="input auth-input"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
        placeholder="123456"
        autoFocus
        required
      />

      {error && <div className="banner banner-error" style={{ marginBottom: 14 }}>{error}</div>}
      {info && !error && <div className="banner" style={{ marginBottom: 14 }}>{info}</div>}
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy !== null || code.replace(/\D/g, '').length !== 6}>
        {busy === 'verify' ? 'Verifying…' : submitLabel}
      </button>
      <button type="button" className="btn btn-secondary btn-block auth-register" disabled={busy !== null || wait > 0} onClick={resend}>
        {busy === 'resend' ? 'Sending…' : wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
      </button>
      <button type="button" className="btn btn-ghost btn-block" onClick={() => onBack('')}>{backLabel}</button>
    </form>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState(null);
  // Set by the reset-password page after a new password is saved.
  const notice = location.state?.notice || '';

  const done = () => navigate(location.state?.from || '/home', { replace: true });

  const handleSignIn = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await login(email.trim(), password);
      if (result.twoFactor) {
        setChallenge(result.twoFactor);
        setBusy(false);
      } else {
        done();
      }
    } catch (err) {
      setError(errorMessage(err, 'Sign in failed'));
      setBusy(false);
    }
  };

  if (challenge) {
    return (
      <div className="auth-page">
        <CodeStep
          challenge={challenge}
          onVerified={done}
          onBack={(message) => {
            setChallenge(null);
            setPassword('');
            setError(message);
          }}
        />
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSignIn}>
        <h1 className="auth-lockup"><img src="/assets/docore-lockup.png" alt="DoCore" /></h1>
        <span className="kicker kicker-brand" style={{ fontSize: 11 }}>Clinician companion</span>
        <p className="auth-sub">Plan, generate and approve patient-education content in English, Hindi and Marathi.</p>

        <label className="label" htmlFor="email">Email</label>
        <input
          id="email"
          className="input auth-input"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="ananya.mehta@clinic.in"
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
        <p className="note" style={{ margin: '-6px 0 16px', textAlign: 'right' }}>
          <Link to="/forgot-password" className="link-btn">Forgot password?</Link>
        </p>

        {notice && !error && <div className="banner" role="status" style={{ marginBottom: 14 }}>{notice}</div>}
        {error && <div className="banner banner-error" style={{ marginBottom: 14 }}>{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <Link to="/register" className="btn btn-secondary btn-block auth-register">Register your practice</Link>
        <p className="fine center mt-16">No patient data is used.</p>
      </form>
    </div>
  );
}
