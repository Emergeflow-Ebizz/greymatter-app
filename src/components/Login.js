import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api';
import { errorMessage } from '../api/client';
import { EMAIL_OK } from '../lib/onboarding';
import { CodeEntry, Wordmark } from './OnboardingParts';
import '../styles/onboarding.css';

// Sign in, in the sign-up flow's style. By default with a 6-digit code emailed to the
// address (no password). Accounts that have a password can still use it; with two-factor
// sign-in on, that's followed by the emailed code too.
export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, verifyLogin } = useAuth();
  const [mode, setMode] = useState('code'); // 'code' | 'password'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Set by the reset-password page after a new password is saved.
  const notice = location.state?.notice || '';

  const done = () => navigate(location.state?.from || '/home', { replace: true });
  const emailOk = EMAIL_OK.test(email.trim());

  const sendCode = async (e) => {
    e.preventDefault();
    if (!emailOk) return;
    setBusy(true);
    setError('');
    try {
      setChallenge(await authApi.requestLoginCode(email.trim()));
    } catch (err) {
      setError(errorMessage(err, 'We couldn’t send your code. Please try again.'));
    }
    setBusy(false);
  };

  const signInWithPassword = async (e) => {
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

  const startOver = (message = '') => {
    setChallenge(null);
    setPassword('');
    setError(message);
  };

  return (
    <div className="ob">
      <div className="ob-center">
        <div className="ob-narrow ob-login">
          <div className="ob-top"><Wordmark /></div>

          {challenge ? (
            <CodeEntry
              eyebrow="Log in"
              challenge={challenge}
              email={email.trim() || challenge.email_hint}
              verify={verifyLogin}
              resend={authApi.resendLoginCode}
              onVerified={done}
              onBack={() => startOver()}
              onEnded={startOver}
              submitLabel="Verify and log in"
              note={mode === 'code' ? 'No account with this email? We send a sign-up link instead of a code.' : null}
            />
          ) : (
            <form className="ob-stack ob-g28 ob-enter" onSubmit={mode === 'code' ? sendCode : signInWithPassword} noValidate>
              <div className="ob-stack ob-g12">
                <p className="ob-eyebrow">Welcome back</p>
                <h1 className="ob-h1 ob-xl">Log in to GreyMatter</h1>
                <p className="ob-lead ob-lg">
                  {mode === 'code' ? 'We email you a 6-digit code. No password needed.' : 'Sign in with the password you set.'}
                </p>
              </div>
              <div className="ob-stack ob-g8">
                <label htmlFor="email" className="ob-label">Work email</label>
                <input id="email" className="ob-input" type="email" autoComplete="email" placeholder="ananya.mehta@clinic.in"
                  value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
              </div>
              {mode === 'password' && (
                <div className="ob-stack ob-g8">
                  <label htmlFor="password" className="ob-label">Password</label>
                  <input id="password" className="ob-input" type="password" autoComplete="current-password"
                    value={password} onChange={(e) => setPassword(e.target.value)} />
                  <Link to="/forgot-password" className="ob-note" style={{ alignSelf: 'flex-end' }}>Forgot password?</Link>
                </div>
              )}
              {notice && !error && <p className="ob-ok" role="status">{notice}</p>}
              {error && <p className="ob-error" role="alert">{error}</p>}
              <div className="ob-stack ob-g12">
                {mode === 'code' ? (
                  <button type="submit" className="ob-btn" disabled={busy || !emailOk}>{busy ? 'Sending code…' : 'Send code'}</button>
                ) : (
                  <button type="submit" className="ob-btn" disabled={busy || !emailOk || !password}>{busy ? 'Signing in…' : 'Sign in'}</button>
                )}
                <button type="button" className="ob-btn-t" onClick={() => { setMode(mode === 'code' ? 'password' : 'code'); setError(''); }}>
                  {mode === 'code' ? 'Use a password instead' : 'Email me a code instead'}
                </button>
              </div>
              <p className="ob-note ob-center-text">New to GreyMatter? <Link to="/register">Get started</Link></p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
