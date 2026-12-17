import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/client';
import { authApi, placesApi, settingsApi, usersApi } from '../api';
import {
  EMAIL_OK, SPECS, brandPreferences, colourName, coloursFromFile, feedPosts, fmtPhone, isLight, names, specFromValue,
} from '../lib/onboarding';
import { CodeEntry, ICONS, Icon, Post, Progress, Wordmark } from './OnboardingParts';
import Loader from './Loader';
import '../styles/onboarding.css';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = 'image/png,image/jpeg,image/webp';
// Set REACT_APP_PRIVACY_URL to the published privacy policy; until then the text isn't a link.
const PRIVACY_URL = process.env.REACT_APP_PRIVACY_URL || '';

// The "+91 98200 12345" the account stores, back to the "98200 12345" the field shows.
const localNumber = (phone) => (phone || '').replace(/^\s*\+91\s*/, '');

// A picked image, kept with a preview URL until the account saves it on the last step.
function useImage() {
  const [image, setImage] = useState(null);
  useEffect(() => () => { if (image?.url) URL.revokeObjectURL(image.url); }, [image]);
  return [image, setImage];
}

// Sign-up, as designed: name and specialty, then email and mobile (a code is emailed), the
// code (the account is created and signed in here), the clinic, and the photo, logo and
// consent. A signed-in account that hasn't finished is brought back to step 4.
export default function Onboarding() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, booting, verifyRegistration, refreshUser } = useAuth();
  const resumed = useRef(false);

  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [specId, setSpecId] = useState('');
  const [otherSpec, setOtherSpec] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState(null);

  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(false);
  const [manual, setManual] = useState(false);
  const [clinic, setClinic] = useState({ address: '', phone: '', email: '' });
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [clinicSaved, setClinicSaved] = useState(false);

  const [photo, setPhoto] = useImage();
  const [logo, setLogo] = useImage();
  const [swatches, setSwatches] = useState([]); // [{hex, on}]
  const [consent, setConsent] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const photoInput = useRef(null);
  const logoInput = useRef(null);

  // Signed in but not finished (a new tab, or back after closing it): continue at the clinic.
  useEffect(() => {
    if (booting || !user || resumed.current || user.onboarding_completed_at !== null) return;
    resumed.current = true;
    const spec = specFromValue(user.specialization);
    setName(names(user.name).clean);
    setSpecId(spec?.id || '');
    if (spec?.id === 'other') setOtherSpec(user.specialization || '');
    setEmail(user.email || '');
    setPhone(localNumber(user.phone));
    if (user.clinic_name) {
      setQuery(user.clinic_name);
      setManual(true);
      setClinic({ address: user.clinic_address || '', phone: localNumber(user.reception_phone), email: user.reception_email || '' });
      setClinicSaved(true);
    }
    setStep(4);
  }, [booting, user]);

  // The clinic search, a moment after typing stops.
  useEffect(() => {
    const q = query.trim();
    if (step !== 4 || picked || manual || q.length < 3) {
      setResults([]);
      setSearched(false);
      return undefined;
    }
    let live = true;
    const timer = setTimeout(() => {
      placesApi.search(q)
        .then((res) => { if (live) { setResults(res.results || []); setSearched(true); } })
        .catch(() => { if (live) { setResults([]); setSearched(true); } });
    }, 350);
    return () => { live = false; clearTimeout(timer); };
  }, [query, picked, manual, step]);

  const spec = SPECS.find((s) => s.id === specId) || null;
  const who = names(name);
  const emailOk = EMAIL_OK.test(email.trim());
  const phoneOk = phone.replace(/\D/g, '').length === 10;
  const chosenColours = logo ? swatches.filter((s) => s.on).map((s) => s.hex) : [];
  const specLabel = spec ? (spec.id === 'other' ? (otherSpec.trim() || 'Doctor') : spec.label) : SPECS[0].label;
  const clinicLine = step >= 5 && clinicSaved && query.trim()
    ? query.trim() + (clinic.phone.trim() ? ` · +91 ${clinic.phone.trim()}` : '')
    : '';

  const feed = useMemo(() => feedPosts({
    specId: spec?.id || 'cardio', specLabel, docName: who.docName, initials: who.initials,
    photoUrl: photo?.url, logoUrl: logo?.url, clinicLine, colours: chosenColours,
  }), [spec, specLabel, who.docName, who.initials, photo, logo, clinicLine, chosenColours.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  if (booting) return <div className="boot"><Loader label="Opening GreyMatter…" /></div>;
  // A finished account has nothing to do here.
  if (user && user.onboarding_completed_at !== null && !busy) return <Navigate to="/home" replace />;

  const go = (next) => { setError(''); setStep(next); };

  const specialization = () => (spec?.id === 'other' ? otherSpec.trim() || null : spec?.value || null);

  const sendCode = async (e) => {
    e.preventDefault();
    if (!emailOk || !phoneOk) return;
    setBusy(true);
    setError('');
    try {
      setChallenge(await authApi.register({
        name: who.docName,
        email: email.trim(),
        phone: `+91 ${phone}`,
        specialization: specialization(),
      }));
      go(3);
    } catch (err) {
      setError(errorMessage(err, 'We couldn’t send your code. Please try again.'));
    }
    setBusy(false);
  };

  const pickResult = (r) => {
    setPicked(true);
    setManual(false);
    setQuery(r.name);
    setClinic({ address: r.address || '', phone: r.phone || '', email: '' });
  };

  const saveClinic = async () => {
    const clinicName = query.trim();
    if (!clinicName) {
      go(5);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await usersApi.update({
        clinic_name: clinicName,
        clinic_address: clinic.address.trim() || null,
        reception_phone: clinic.phone.trim() ? `+91 ${clinic.phone.trim()}` : null,
        reception_email: clinic.email.trim() || null,
      });
      setClinicSaved(true);
      go(5);
    } catch (err) {
      setError(errorMessage(err, 'We couldn’t save your clinic details.'));
    }
    setBusy(false);
  };

  const pickImage = (setter, onPicked) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.split(',').includes(file.type)) {
      setError('Choose a PNG, JPG or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('That image is over 5MB. Choose a smaller one.');
      return;
    }
    setError('');
    setter({ file, url: URL.createObjectURL(file) });
    if (onPicked) await onPicked(file);
  };

  const onLogo = async (file) => {
    const colours = await coloursFromFile(file);
    setSwatches(colours.map((hex) => ({ hex, on: true })));
  };

  const letMeIn = async () => {
    if (!consent) return;
    setBusy(true);
    setError('');
    try {
      if (photo) await usersApi.uploadPhoto(photo.file);
      if (logo) await usersApi.uploadLogo(logo.file);
      if (logo && chosenColours.length) {
        const current = await settingsApi.get();
        await settingsApi.update({ brand_preferences: brandPreferences(current.brand_preferences, chosenColours) });
      }
      await usersApi.completeOnboarding();
      await refreshUser();
      navigate('/home', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Something went wrong. Please try again.'));
      setBusy(false);
    }
  };

  if (step === 1) {
    return (
      <div className="ob">
        <div className="ob-center">
          <form className="ob-narrow ob-enter" onSubmit={(e) => { e.preventDefault(); if (who.clean && spec) go(2); }}>
            <div className="ob-top">
              <Wordmark />
              <Progress step={1} />
            </div>
            <div className="ob-stack ob-g12">
              <p className="ob-eyebrow">Get started</p>
              <h1 className="ob-h1 ob-xl">Let’s make your first posts</h1>
              <p className="ob-lead ob-lg">Two details and we’ll show you what your feed could look like.</p>
            </div>
            <div className="ob-stack ob-g8">
              <label htmlFor="docname" className="ob-label">Your name</label>
              <div className="ob-row">
                <span className="ob-prefix">Dr.</span>
                <input id="docname" className="ob-input" type="text" autoComplete="name" placeholder="Ananya Mehta" maxLength={120}
                  value={name} onChange={(e) => setName(e.target.value.replace(/^\s*dr\.?\s+/i, ''))} />
              </div>
            </div>
            <fieldset className="ob-fieldset">
              <legend>Your specialty</legend>
              <div className="ob-specgrid">
                {SPECS.map((s) => (
                  <button key={s.id} type="button" className="ob-tile" aria-pressed={s.id === specId} onClick={() => setSpecId(s.id)}>
                    <Icon d={s.d} size={24} />
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
              {specId === 'other' && (
                <div className="ob-stack ob-g8 ob-enter" style={{ marginTop: 8 }}>
                  <label htmlFor="otherspec" className="ob-label">Which specialty?</label>
                  <input id="otherspec" className="ob-input" type="text" placeholder="e.g. Neurology" maxLength={120}
                    value={otherSpec} onChange={(e) => setOtherSpec(e.target.value)} />
                </div>
              )}
            </fieldset>
            <button type="submit" className="ob-btn" disabled={!(who.clean && spec)}>Show my posts</button>
            <p className="ob-note ob-center-text">Already have an account? <Link to="/login" state={location.state}>Log in</Link></p>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="ob">
      <div className="ob-split">
        <div className="ob-formcol ob-slidein">
          <div className="ob-top">
            <Wordmark />
            <Progress step={step} />
          </div>

          {step === 2 && (
            <form className="ob-stack ob-g28 ob-enter" onSubmit={sendCode} noValidate>
              <div className="ob-stack ob-g12">
                <p className="ob-eyebrow">Step 2 of 5</p>
                <h1 className="ob-h1">These posts are yours, {who.docShort}</h1>
                <p className="ob-lead">Each one carries your name. Tell us where to send your login code.</p>
              </div>
              <div className="ob-stack ob-g8">
                <label htmlFor="email" className="ob-label">Work email</label>
                <input id="email" className="ob-input" type="email" autoComplete="email" placeholder="ananya.mehta@clinic.in"
                  value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="ob-stack ob-g8">
                <label htmlFor="phone" className="ob-label">Mobile number</label>
                <div className="ob-row">
                  <span className="ob-prefix">+91</span>
                  <input id="phone" className="ob-input" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98200 00000"
                    value={phone} onChange={(e) => setPhone(fmtPhone(e.target.value))} />
                </div>
              </div>
              <p className="ob-note">No password needed. We email you a 6-digit code each time you log in.</p>
              {error && <p className="ob-error" role="alert">{error}</p>}
              <div className="ob-stack ob-g12">
                <button type="submit" className="ob-btn" disabled={busy || !(emailOk && phoneOk)}>{busy ? 'Sending code…' : 'Send code'}</button>
                <button type="button" className="ob-btn-t" onClick={() => go(1)}>Back</button>
              </div>
            </form>
          )}

          {step === 3 && challenge && (
            <>
              <CodeEntry
                eyebrow="Step 3 of 5"
                challenge={challenge}
                email={email.trim()}
                verify={verifyRegistration}
                resend={authApi.resendRegistrationCode}
                onVerified={() => { resumed.current = true; go(4); }}
                onBack={() => go(2)}
                onEnded={(message) => { setChallenge(null); setStep(2); setError(message); }}
              />
            </>
          )}

          {step === 4 && (
            <div className="ob-stack ob-g28 ob-enter">
              <div className="ob-stack ob-g12">
                <p className="ob-eyebrow">Step 4 of 5</p>
                <h1 className="ob-h1">Where do you practise?</h1>
                <p className="ob-lead">We add your clinic to every post so patients know where to find you. Optional.</p>
              </div>
              <div className="ob-stack ob-g8">
                <label htmlFor="clinic" className="ob-label">Clinic name</label>
                <div className="ob-search">
                  <Icon d={ICONS.search} stroke="#44546A" />
                  <input id="clinic" className="ob-input ob-with-icon" type="text" autoComplete="organization" maxLength={255}
                    placeholder="Start typing, e.g. Mumbai Heart Clinic" value={query}
                    onChange={(e) => { setQuery(e.target.value); setPicked(false); setClinicSaved(false); }} />
                </div>
                {searched && !picked && !manual && (
                  <div className="ob-results ob-enter">
                    {results.length > 0 && <p className="ob-results-head">RESULTS FROM GOOGLE</p>}
                    {results.map((r) => (
                      <button key={r.id || r.name + r.address} type="button" className="ob-result" onClick={() => pickResult(r)}>
                        <Icon d={ICONS.pin} stroke="#0D519B" />
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <span className="ob-result-name">{r.name}</span>
                          <span className="ob-result-addr">{r.address}</span>
                        </span>
                      </button>
                    ))}
                    <button type="button" className="ob-manual" onClick={() => { setManual(true); setPicked(false); setClinic({ address: '', phone: '', email: '' }); }}>
                      Can’t find your clinic? Enter details yourself
                    </button>
                  </div>
                )}
              </div>
              {(picked || manual) && (
                <div className="ob-stack ob-g20 ob-enter">
                  {picked && (
                    <div className="ob-found">
                      <Icon d={ICONS.check} size={18} stroke="#0D519B" width={2} />
                      <p>Found on Google. Edit anything that’s off.</p>
                    </div>
                  )}
                  <div className="ob-stack ob-g8">
                    <label htmlFor="addr" className="ob-label">Clinic address</label>
                    <textarea id="addr" className="ob-textarea" rows={3} maxLength={500} placeholder="Shop, building, area, city, PIN"
                      value={clinic.address} onChange={(e) => setClinic({ ...clinic, address: e.target.value })} />
                  </div>
                  <div className="ob-stack ob-g8">
                    <label htmlFor="rphone" className="ob-label">Reception phone</label>
                    <div className="ob-row">
                      <span className="ob-prefix">+91</span>
                      <input id="rphone" className="ob-input" type="tel" inputMode="numeric" placeholder="22 2640 0000" maxLength={20}
                        value={clinic.phone} onChange={(e) => setClinic({ ...clinic, phone: e.target.value.replace(/[^\d ]/g, '') })} />
                    </div>
                  </div>
                  <div className="ob-stack ob-g8">
                    <label htmlFor="remail" className="ob-label">Reception email</label>
                    <input id="remail" className="ob-input" type="email" placeholder="reception@clinic.in"
                      value={clinic.email} onChange={(e) => setClinic({ ...clinic, email: e.target.value })} />
                    {picked && <p className="ob-note">Google doesn’t list clinic emails. Add one if you want patients to see it.</p>}
                  </div>
                  <p className="ob-note">Patients see these on your posts.</p>
                </div>
              )}
              {error && <p className="ob-error" role="alert">{error}</p>}
              <div className="ob-stack ob-g12">
                <div className="ob-buttons">
                  <button type="button" className="ob-btn" disabled={busy} onClick={saveClinic}>{busy ? 'Saving…' : 'Continue'}</button>
                  <button type="button" className="ob-btn-2" disabled={busy} onClick={() => go(5)}>Skip for now</button>
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="ob-stack ob-g24 ob-enter">
              <div className="ob-stack ob-g12">
                <p className="ob-eyebrow">Step 5 of 5</p>
                <h1 className="ob-h1">Make it look like your clinic</h1>
                <p className="ob-lead">All optional. You can change these any time in Settings.</p>
              </div>
              <div className="ob-card">
                <div className="ob-card-row">
                  {photo
                    ? <img className="ob-avatar" src={photo.url} alt="You" />
                    : <span className="ob-avatar ob-empty">{who.initials}</span>}
                  <div className="ob-card-text">
                    <span className="ob-card-title">Your photo</span>
                    <span className="ob-note">Appears on every post</span>
                  </div>
                  <input ref={photoInput} type="file" accept={IMAGE_TYPES} className="ob-visually-hidden" aria-label="Upload your photo"
                    tabIndex={-1} onChange={pickImage(setPhoto)} />
                  <button type="button" className="ob-btn-2 ob-sm" disabled={busy}
                    onClick={() => (photo ? setPhoto(null) : photoInput.current?.click())}>
                    {photo ? 'Remove' : 'Upload'}
                  </button>
                </div>
              </div>
              <div className="ob-card">
                <div className="ob-card-row">
                  {logo
                    ? <img className="ob-logo" src={logo.url} alt="Clinic logo" />
                    : <span className="ob-logo ob-empty"><Icon d={ICONS.image} size={22} stroke="#44546A" /></span>}
                  <div className="ob-card-text">
                    <span className="ob-card-title">Clinic logo</span>
                    <span className="ob-note">We pick your brand colours from it</span>
                  </div>
                  <input ref={logoInput} type="file" accept={IMAGE_TYPES} className="ob-visually-hidden" aria-label="Upload your clinic logo"
                    tabIndex={-1} onChange={pickImage(setLogo, onLogo)} />
                  <button type="button" className="ob-btn-2 ob-sm" disabled={busy}
                    onClick={() => { if (logo) { setLogo(null); setSwatches([]); } else logoInput.current?.click(); }}>
                    {logo ? 'Remove' : 'Upload'}
                  </button>
                </div>
                {logo && swatches.length > 0 && (
                  <div className="ob-swatches-panel ob-enter">
                    <span className="ob-label">Colours from your logo</span>
                    <span className="ob-note">Selected for you. Tap one to leave it out.</span>
                    <div className="ob-swatches">
                      {swatches.map((sw, i) => (
                        <button key={sw.hex} type="button" className="ob-swatch" style={{ background: sw.hex }} aria-pressed={sw.on}
                          aria-label={`${colourName(sw.hex)} ${sw.hex}${sw.on ? ', selected' : ''}`}
                          onClick={() => setSwatches(swatches.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))}>
                          {sw.on && <Icon d={ICONS.check} stroke={isLight(sw.hex) ? '#111928' : '#FFFFFF'} width={2.5} />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="ob-consent">
                <input id="consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <label htmlFor="consent">
                  I agree to the {PRIVACY_URL ? <a href={PRIVACY_URL} target="_blank" rel="noreferrer">Privacy policy</a> : 'Privacy policy'} and
                  allow GreyMatter to process my details to create my content.
                </label>
              </div>
              {error && <p className="ob-error" role="alert">{error}</p>}
              <div className="ob-stack ob-g12">
                <button type="button" className="ob-btn" disabled={busy || !consent} onClick={letMeIn}>{busy ? 'Setting up…' : 'Let me in'}</button>
                <button type="button" className="ob-btn-t" disabled={busy} onClick={() => go(4)}>Back</button>
              </div>
            </div>
          )}
        </div>

        <FeedPreview feed={feed} specLabel={specLabel} docShort={who.docShort} />
      </div>
    </div>
  );
}

function FeedPreview({ feed, specLabel, docShort }) {
  return (
    <div className="ob-feed ob-feedin">
      <div className="ob-feed-pill"><i /><span>Your feed preview · {specLabel}</span></div>
      <div className="ob-feedmask" aria-hidden="true">
        <div className="ob-feedcols">
          {[feed.colA, feed.colB].map((col, c) => (
            <div key={c} className={`ob-col${c ? ' ob-colB' : ''}`}>
              {col.concat(col).map((p, i) => <div key={i}><Post p={p} /></div>)}
            </div>
          ))}
        </div>
      </div>
      <div className="ob-pop ob-pill ob-p1" aria-hidden="true" style={{ left: '8%', top: '24%' }}>
        <Icon d={ICONS.heart} size={16} fill="#E5484D" /><span>+124</span>
      </div>
      <div className="ob-pop ob-comment ob-p2" aria-hidden="true" style={{ right: '6%', top: '36%' }}>
        <i style={{ background: '#F2C29B' }} /><span><strong>Priya S.</strong><span>Thank you, {docShort}! Sharing with my parents.</span></span>
      </div>
      <div className="ob-pop ob-pill ob-p3" aria-hidden="true" style={{ left: '38%', top: '58%' }}>
        <Icon d={ICONS.heart} size={16} fill="#E5484D" /><span>+58</span>
      </div>
      <div className="ob-pop ob-comment ob-p4" aria-hidden="true" style={{ left: '6%', top: '70%' }}>
        <i style={{ background: '#A8C7E8' }} /><span><strong>Rahul K.</strong><span>Booked an appointment after reading this.</span></span>
      </div>
      <div className="ob-pop ob-pill ob-p5" aria-hidden="true" style={{ right: '10%', top: '16%' }}>
        <Icon d={ICONS.comment} size={16} stroke="#0D519B" width={2} /><span>+17 comments</span>
      </div>
      <div className="ob-pop ob-comment ob-p6" aria-hidden="true" style={{ right: '8%', top: '80%' }}>
        <i style={{ background: '#C9DDB0' }} /><span><strong>Meera J.</strong><span>Saved this one. Very clear.</span></span>
      </div>
    </div>
  );
}
