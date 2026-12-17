import { useEffect, useState } from 'react';
import { errorMessage } from '../api/client';
import '../styles/onboarding.css';

// Line icons (Lucide shapes, 1.5px stroke) used across the sign-up flow.
export function Icon({ d, size = 20, stroke = 'currentColor', width = 1.5, fill = 'none', style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={fill === 'none' ? stroke : 'none'} strokeWidth={width}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>
      <path d={d} />
    </svg>
  );
}

export const ICONS = {
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM22 6l-10 7L2 6',
  search: 'M3 11a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M21 21l-4.34-4.34',
  pin: 'M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0ZM9 10a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
  check: 'M20 6 9 17l-5-5',
  image: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M21 15l-3.09-3.09a2 2 0 0 0-2.82 0L6 21',
  heart: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
  comment: 'M7.9 20A9 9 0 1 0 4 16.1L2 22Z',
};

export function Wordmark() {
  return <img src="/assets/greymatter-lockup.png" alt="GreyMatter" className="ob-wordmark" />;
}

export function Progress({ step }) {
  return (
    <div className="ob-progress" role="img" aria-label={`Step ${Math.min(step, 5)} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={i <= step ? 'on' : ''} />)}
    </div>
  );
}

// One sample post of the feed preview, in the doctor's name and colours.
export function Post({ p }) {
  return (
    <div className="ob-post" style={{ background: p.bg, color: p.fg }}>
      <div className="ob-post-top">
        <span className="ob-post-tag" style={{ background: p.tagBg, color: p.tagFg }}>{p.tag}</span>
        <span className="ob-post-meta">
          {p.kind === 'c' && <span style={{ color: p.sub }}>1/5</span>}
          {p.logoUrl && <span className="ob-post-logo"><img src={p.logoUrl} alt="" /></span>}
        </span>
      </div>
      <div className="ob-post-body">
        {p.kind === 'm' && (
          <>
            <span className="ob-post-kicker" style={{ color: p.sub }}>MYTH</span>
            <span className="ob-post-myth">{p.title}</span>
            <span className="ob-post-kicker" style={{ color: p.sub, marginTop: 4 }}>FACT</span>
            <span className="ob-post-fact">{p.fact}</span>
          </>
        )}
        {p.kind === 'q' && (
          <>
            <span className="ob-post-quote-mark" style={{ color: p.sub }} aria-hidden="true">“</span>
            <span className="ob-post-quote">{p.title}</span>
          </>
        )}
        {(p.kind === 'c' || p.kind === 't') && <span className="ob-post-title">{p.title}</span>}
      </div>
      <div className="ob-post-foot" style={{ borderTopColor: p.line }}>
        <div className="ob-post-who">
          {p.photoUrl
            ? <img className="ob-post-avatar" src={p.photoUrl} alt="" />
            : <span className="ob-post-avatar" style={{ background: p.avBg, color: p.avFg }}>{p.initials}</span>}
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span className="ob-post-name">{p.docName}</span>
            <span className="ob-post-spec" style={{ color: p.sub }}>{p.specLabel}</span>
          </span>
        </div>
        {p.clinicLine && <span className="ob-post-clinic" style={{ color: p.sub }}>{p.clinicLine}</span>}
      </div>
    </div>
  );
}

// "Check your inbox": the 6-digit code for a challenge, with the resend countdown. Used by the
// sign-up flow (step 3) and by the sign-in page.
export function CodeEntry({
  challenge, email, eyebrow, verify, resend, onVerified, onBack, onEnded, backLabel = 'Wrong email? Change it',
  submitLabel = 'Verify and continue', note = null,
}) {
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(challenge.resend_after ?? 60);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  useEffect(() => {
    if (!sent) return undefined;
    const timer = setTimeout(() => setSent(false), 3000);
    return () => clearTimeout(timer);
  }, [sent]);

  // A locked or finished challenge can't be retried: only starting again helps.
  const isFinal = (err) => ['challenge_invalid', 'too_many_attempts', 'too_many_codes'].includes(err?.response?.data?.code);

  const submit = async (e) => {
    e.preventDefault();
    if (code.length !== 6) {
      setError('Enter all 6 digits to continue.');
      return;
    }
    setBusy('verify');
    setError('');
    try {
      await verify(challenge.challenge_id, code);
      onVerified();
    } catch (err) {
      setBusy(null);
      setCode('');
      if (isFinal(err)) {
        onEnded(errorMessage(err));
        return;
      }
      setError(errorMessage(err, 'That code could not be checked'));
    }
  };

  const sendAgain = async () => {
    setBusy('resend');
    setError('');
    try {
      const res = await resend(challenge.challenge_id);
      setWait(res.resend_after ?? 60);
      setCode('');
      setSent(true);
    } catch (err) {
      const retry = err?.response?.data?.retry_after;
      if (retry) setWait(retry);
      if (isFinal(err)) {
        onEnded(errorMessage(err));
        return;
      }
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const mm = Math.floor(wait / 60);
  const ss = String(wait % 60).padStart(2, '0');

  return (
    <form className="ob-stack ob-g28 ob-enter" onSubmit={submit} noValidate>
      <div className="ob-stack ob-g12">
        {eyebrow && <p className="ob-eyebrow">{eyebrow}</p>}
        <h1 className="ob-h1">Check your inbox</h1>
        <p className="ob-lead">We sent a 6-digit code to <strong>{email}</strong></p>
        {note && <p className="ob-note">{note}</p>}
      </div>
      <div className="ob-stack ob-g8">
        <label htmlFor="otp" className="ob-label">Verification code</label>
        <input
          id="otp"
          className="ob-input ob-otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={6}
          value={code}
          autoFocus
          onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
          aria-describedby={error ? 'otp-error' : undefined}
        />
        {error && <p className="ob-error" id="otp-error" role="alert">{error}</p>}
      </div>
      <button type="submit" className="ob-btn" disabled={busy !== null || code.length !== 6}>
        {busy === 'verify' ? 'Verifying…' : submitLabel}
      </button>
      <div className="ob-stack ob-g12">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          {wait > 0 ? (
            <span className="ob-note" style={{ minHeight: 44, display: 'flex', alignItems: 'center' }}>Resend code in {mm}:{ss}</span>
          ) : (
            <button type="button" className="ob-btn-t" disabled={busy !== null} onClick={sendAgain}>
              {busy === 'resend' ? 'Sending…' : 'Resend code'}
            </button>
          )}
          <button type="button" className="ob-btn-t" onClick={onBack}>{backLabel}</button>
        </div>
        {sent && <p className="ob-ok ob-enter" role="status">New code sent.</p>}
        <div className="ob-hint">
          <Icon d={ICONS.mail} stroke="#0D519B" />
          <p className="ob-note">Can’t find it? Check your spam or promotions folder. Codes usually arrive within a minute.</p>
        </div>
      </div>
    </form>
  );
}
