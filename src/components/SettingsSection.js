import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Layout from './Layout';
import { formatInr } from './Settings';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi, notificationsApi, plansApi, settingsApi, usersApi } from '../api';
import { errorMessage } from '../api/client';
import { CONTENT_TYPES, LANGUAGES, OFFERED_CONTENT_TYPES, SPECIALIZATIONS, TONES, initials, relativeTime } from '../lib/format';
import ImagePickRow from './ImagePickRow';
import BrandColorPanel from './BrandColorPanel';
import { chosenColours } from '../lib/studioDesign';
import Loader from './Loader';
import { PASSWORD_MAX, PASSWORD_RULE, passwordProblem } from '../lib/password';

/* Building blocks */

function Switch({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)} />
  );
}

function ToggleRow({ label, meta, on, onChange }) {
  return (
    <div className="setting-row" style={{ cursor: 'default' }}>
      <div>
        <span className="setting-label">{label}</span>
        {meta && <span className="setting-meta">{meta}</span>}
      </div>
      <Switch on={on} onChange={onChange} label={label} />
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <label style={{ display: 'block' }}>
      <span className="label">{label}</span>
      {children}
      {hint && <p className="fine" style={{ margin: '6px 0 0' }}>{hint}</p>}
    </label>
  );
}

// Loads a resource, keeps an editable draft and saves it with a PATCH.
function useResource(load) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    load().then(setData).catch((e) => setError(errorMessage(e)));
  }, [load]);
  return [data, setData, error];
}

/* Sections */

function ProfileSection() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    name: user.name || '',
    credential: user.credential || '',
    registration_number: user.registration_number || '',
    phone: user.phone || '',
    clinic_name: user.clinic_name || '',
    clinic_address: user.clinic_address || '',
    reception_phone: user.reception_phone || '',
    reception_email: user.reception_email || '',
  }));
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Add your name to continue.');
    setSaving(true);
    try {
      // Blank reception details are cleared (an empty string is not a valid email).
      setUser(await usersApi.update({
        ...form,
        reception_phone: form.reception_phone.trim() || null,
        reception_email: form.reception_email.trim() || null,
      }));
      toast('Profile saved.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  return (
    <form className="card form" onSubmit={save}>
      <Field label="Full name"><input className="input" value={form.name} onChange={set('name')} /></Field>
      <Field label="Credentials"><input className="input" value={form.credential} onChange={set('credential')} placeholder="MBBS, MD" /></Field>
      <Field label="Registration number"><input className="input" value={form.registration_number} onChange={set('registration_number')} /></Field>
      <Field label="Phone"><input className="input" value={form.phone} onChange={set('phone')} placeholder="+91 98200 00000" /></Field>
      <Field label="Clinic name"><input className="input" value={form.clinic_name} onChange={set('clinic_name')} /></Field>
      <Field label="Clinic address"><textarea className="textarea" value={form.clinic_address} onChange={set('clinic_address')} /></Field>
      <Field label="Reception phone"><input className="input" type="tel" value={form.reception_phone} onChange={set('reception_phone')} placeholder="+91 22 2640 0000" /></Field>
      <Field label="Reception email" hint="The reception phone and email appear on every carousel's closing slide as the clinic's contact. Your own phone is never shown.">
        <input className="input" type="email" value={form.reception_email} onChange={set('reception_email')} placeholder="reception@clinic.in" />
      </Field>
      <div className="kv" style={{ borderTop: 0, padding: 0 }}>Sign-in email <b>{user.email}</b></div>
      <button className="btn btn-primary btn-block btn-md" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
    </form>
  );
}

function SpecializationSection() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    specialization: user.specialization || SPECIALIZATIONS[0],
    sub_speciality: user.sub_speciality || '',
    patient_mix: user.patient_mix || '',
  }));
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const options = SPECIALIZATIONS.includes(form.specialization) ? SPECIALIZATIONS : [form.specialization, ...SPECIALIZATIONS];

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      setUser(await usersApi.update(form));
      toast('Specialization saved.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card form" onSubmit={save}>
      <Field label="Primary specialization">
        <select className="select" value={form.specialization} onChange={set('specialization')}>
          {options.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Field>
      <Field label="Sub-speciality"><input className="input" value={form.sub_speciality} onChange={set('sub_speciality')} placeholder="e.g. Interventional cardiology" /></Field>
      <Field label="Patient mix"><input className="input" value={form.patient_mix} onChange={set('patient_mix')} placeholder="e.g. Adults 35+" /></Field>
      <p className="fine">Drives topic suggestions, audience presets and your trending feed.</p>
      <button className="btn btn-primary btn-block btn-md" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
    </form>
  );
}

function PrefsSection({ render }) {
  const toast = useToast();
  const [prefs, setPrefs, error] = useResource(settingsApi.get);

  // Saves immediately and rolls back if the API rejects the change.
  const patch = async (fields, message) => {
    const previous = prefs;
    setPrefs({ ...prefs, ...fields });
    try {
      setPrefs(await settingsApi.update(fields));
      if (message) toast(message);
    } catch (e) {
      setPrefs(previous);
      toast.error(errorMessage(e));
    }
  };

  if (error) return <div className="banner banner-error">{error}</div>;
  if (!prefs) return <Loader label="Loading…" />;
  return render(prefs, patch);
}

function LanguagesSection() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isFree = !user.beta && user.plan_tier === 'FREE';

  return (
    <PrefsSection
      render={(prefs, patch) => {
        const selected = prefs.preferred_languages || [];
        const toggle = (lang, on) => {
          const next = on ? [...selected, lang] : selected.filter((l) => l !== lang);
          patch({ preferred_languages: next }, `${lang} turned ${on ? 'on' : 'off'}.`);
        };
        return (
          <>
            <div className="list-card">
              {LANGUAGES.map((l) => (
                <ToggleRow
                  key={l.value}
                  label={`${l.value}${l.value !== 'English' ? ` · ${l.label}` : ''}`}
                  meta={l.value === 'English' ? 'Default · always available' : isFree ? 'Pro feature' : 'Included in your plan'}
                  on={l.value === 'English' || selected.includes(l.value)}
                  onChange={(on) => {
                    if (l.value === 'English') return;
                    if (isFree) navigate('/settings/pricing');
                    else toggle(l.value, on);
                  }}
                />
              ))}
            </div>
            {isFree && <div className="banner">Free plan is English only. Upgrade to Pro to add Hindi and Marathi.</div>}
          </>
        );
      }}
    />
  );
}

function ContentSection() {
  return (
    <PrefsSection
      render={(prefs, patch) => (
        <>
          <div className="card form">
            <Field label="Default format">
              <select className="select" value={prefs.default_content_type} onChange={(e) => patch({ default_content_type: e.target.value }, 'Default format saved.')}>
                {CONTENT_TYPES.filter((t) => OFFERED_CONTENT_TYPES.includes(t) || t.value === prefs.default_content_type)
                  .map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </Field>
            <Field label="Default tone">
              <select className="select" value={prefs.default_tone} onChange={(e) => patch({ default_tone: e.target.value }, 'Default tone saved.')}>
                {(TONES.includes(prefs.default_tone) ? TONES : [prefs.default_tone, ...TONES]).map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <DisclaimerField value={prefs.disclaimer_text} onSave={(v) => patch({ disclaimer_text: v }, 'Disclaimer saved.')} />
          </div>
          <div className="list-card">
            <ToggleRow
              label="Always append citations"
              meta="Footer on every asset"
              on={prefs.always_append_citations}
              onChange={(on) => patch({ always_append_citations: on }, `Citations turned ${on ? 'on' : 'off'}.`)}
            />
          </div>
        </>
      )}
    />
  );
}

function DisclaimerField({ value, onSave }) {
  const [draft, setDraft] = useState(value);
  return (
    <Field label="Disclaimer">
      <div className="row gap-8">
        <input className="input" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="button" className="btn btn-secondary" style={{ height: 50 }} disabled={draft === value} onClick={() => onSave(draft)}>Save</button>
      </div>
    </Field>
  );
}

const PALETTES = ['Navy / teal', 'Navy / green', 'Clinic red / grey', 'Monochrome'];
const TYPEFACES = ['Sora + Manrope', 'Manrope only', 'Georgia + Manrope'];
const CORNERS = [['tl', 'Top left'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['br', 'Bottom right']];

function BrandImages() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(null);

  const upload = async (kind, file) => {
    setBusy(kind);
    try {
      setUser(await (kind === 'logo' ? usersApi.uploadLogo(file) : usersApi.uploadPhoto(file)));
      toast(kind === 'logo' ? 'Clinic logo updated.' : 'Profile photo updated.');
    } catch (e) {
      toast.error(`Upload failed: ${errorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <ImagePickRow kind="logo" title="Clinic logo" hint="Applied to templates" url={user.logo_url}
        busy={busy === 'logo'} onPick={(f) => upload('logo', f)} />
      <ImagePickRow kind="photo" title="Doctor photo" hint="Shown on posts" url={user.photo_url}
        fallback={initials(user.name)} busy={busy === 'photo'} onPick={(f) => upload('photo', f)} />
    </>
  );
}

// Brand colours are edited as a draft and saved together, so picking eight colours doesn't
// save eight times.
function BrandColours({ brand, onSave }) {
  const saved = { brand_colors: brand.brand_colors || [], brand_gradient: brand.brand_gradient || null };
  const [draft, setDraft] = useState(saved);
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  return (
    <div className="card">
      <span className="label">Brand colours</span>
      <p className="fine" style={{ margin: '2px 0 12px' }}>
        Up to 8 colours and a gradient. Once you pick them, your content uses only these: carousel backgrounds, slide accents and the AI pictures.
      </p>
      <BrandColorPanel value={draft} onChange={setDraft} />
      <div className="row gap-8" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-secondary btn-xs" disabled={!changed} onClick={() => setDraft(saved)}>Undo</button>
        <button type="button" className="btn btn-primary btn-xs" disabled={!changed} onClick={() => onSave(draft)}>Save colours</button>
      </div>
    </div>
  );
}

function BrandSection() {
  return (
    <PrefsSection
      render={(prefs, patch) => {
        const brand = prefs.brand_preferences || {};
        const update = (fields, message) => patch({ brand_preferences: { ...brand, ...fields } }, message);
        return (
          <>
            <div className="card form">
              <Field label="Palette" hint={chosenColours(brand).length ? 'Not used: your content follows the brand colours you picked below.' : 'Used until you pick your own brand colours below.'}>
                <select className="select" value={brand.palette} onChange={(e) => update({ palette: e.target.value }, 'Palette saved.')}>
                  {(PALETTES.includes(brand.palette) ? PALETTES : [brand.palette, ...PALETTES]).map((p) => <option key={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="Typeface">
                <select className="select" value={brand.typeface} onChange={(e) => update({ typeface: e.target.value }, 'Typeface saved.')}>
                  {(TYPEFACES.includes(brand.typeface) ? TYPEFACES : [brand.typeface, ...TYPEFACES]).map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <div>
                <span className="label label-chips">Logo position</span>
                <div className="row gap-7 wrap">
                  {CORNERS.map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`tab-sq ${brand.watermark_position === key ? 'on' : ''}`}
                      onClick={() => update({ watermark_position: key }, `Logo moved to ${label.toLowerCase()}.`)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <BrandColours brand={brand} onSave={(colours) => update(colours, 'Brand colours saved.')} />
            <BrandImages />
            <p className="fine">Applied to every template and export.</p>
          </>
        );
      }}
    />
  );
}

const NOTIF_TOGGLES = [
  ['push_enabled', 'Push notifications', 'Generation, approval and limit alerts'],
  ['email_enabled', 'Email notifications', 'Daily digest'],
  ['in_app_enabled', 'In-app notifications', 'Badge and notification panel'],
  ['notify_content_ready', 'Content ready', 'When an asset finishes generating'],
  ['notify_approval_requests', 'Approval requests', 'When content is waiting on you'],
  ['notify_usage_warnings', 'Usage warnings', 'At 80% and 100% of your limits'],
  ['notify_weekly_plan_digest', 'Weekly plan digest', 'Sunday evening summary'],
];

function NotificationsSection() {
  const toast = useToast();
  const [settings, setSettings, error] = useResource(notificationsApi.settings);

  const toggle = async (key, label, on) => {
    const previous = settings;
    setSettings({ ...settings, [key]: on });
    try {
      setSettings(await notificationsApi.updateSettings({ [key]: on }));
      toast(`${label} turned ${on ? 'on' : 'off'}.`);
    } catch (e) {
      setSettings(previous);
      toast.error(errorMessage(e));
    }
  };

  if (error) return <div className="banner banner-error">{error}</div>;
  if (!settings) return <Loader label="Loading…" />;

  return (
    <>
      <p className="body">Choose how GreyMatter reaches you.</p>
      <div className="list-card">
        {NOTIF_TOGGLES.map(([key, label, meta]) => (
          <ToggleRow key={key} label={label} meta={meta} on={settings[key]} onChange={(on) => toggle(key, label, on)} />
        ))}
      </div>
    </>
  );
}

function Meter({ label, used, limit, percent }) {
  const color = percent >= 100 ? 'var(--danger)' : percent >= 80 ? 'var(--warn)' : 'var(--primary)';
  return (
    <div>
      <div className="meter-label"><span>{label}</span><span>{used} / {limit}</span></div>
      <div className="meter"><span style={{ width: `${Math.min(100, percent)}%`, background: color }} /></div>
    </div>
  );
}

// During the beta, plans and billing are off: every feature is open, with no limits.
function BetaNotice() {
  return (
    <section className="card" role="status">
      <span className="kicker kicker-brand">Beta</span>
      <h3 className="card-title-lg mt-6">Plans &amp; billing are disabled for beta testers</h3>
      <p className="body mt-6">Every feature is open to you during the beta, with no credit or image limits. Nothing is charged.</p>
    </section>
  );
}

function BillingSection() {
  const { user } = useAuth();
  return user.beta ? <BetaNotice /> : <PaidBillingSection />;
}

function PaidBillingSection() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [usage, , error] = useResource(plansApi.usage);
  const [plans] = useResource(plansApi.list);
  const plan = plans?.find((p) => p.tier === user.plan_tier);

  return (
    <>
      <section className="billing-hero">
        <span className="kicker">Current plan</span>
        <div className="hero-name" style={{ fontSize: 24, marginTop: 6 }}>
          {plan ? planName(plan) : user.plan_tier.charAt(0) + user.plan_tier.slice(1).toLowerCase()}
        </div>
        <div style={{ font: '500 14px var(--body)', opacity: 0.9 }}>
          {plan ? `${formatInr(plan.price_inr)} / month · billed monthly` : ' '}
        </div>
      </section>
      {error && <div className="banner banner-error">{error}</div>}
      {usage && (
        <section className="card form" style={{ gap: 13 }}>
          <Meter label="AI credits" used={usage.credits_used} limit={usage.credits_limit} percent={usage.credits_percent} />
          <Meter label="Images" used={usage.images_used} limit={usage.images_limit} percent={usage.images_percent} />
          {plan && (
            <div className="meter-label" style={{ paddingTop: 11, borderTop: '1px solid var(--divider)' }}>
              <span>Storage</span><span>{plan.storage_gb} GB included</span>
            </div>
          )}
        </section>
      )}
      <button className="btn btn-primary btn-block btn-md" onClick={() => navigate('/settings/pricing')}>
        {user.plan_tier === 'PREMIUM' ? 'Change plan' : 'Upgrade plan'}
      </button>
      <button className="btn btn-secondary btn-block btn-md" onClick={() => toast('Payment methods are managed at checkout.')}>
        Manage payment method
      </button>
    </>
  );
}

const TIER_ORDER = ['FREE', 'PRO', 'PREMIUM'];
const PLAN_ROWS = [
  ['AI credits / month', (p) => p.monthly_credits.toLocaleString('en-IN')],
  ['Images / month', (p) => p.monthly_images.toLocaleString('en-IN')],
  ['Languages', (p) => (p.tier === 'FREE' ? 'English only' : 'English, Hindi, Marathi')],
  ['Templates', (p) => (p.unlocked_template_tiers.length >= 3 ? 'All, incl. Premium' : p.unlocked_template_tiers.length === 2 ? 'Free + Pro' : 'Free library')],
  ['Storage', (p) => `${p.storage_gb} GB`],
];
// The benefit lines set for each plan in the admin panel, shown when any plan has some.
const FEATURES_ROW = ['Also included', (p) => (p.features?.length ? (
  <ul style={{ margin: 0, paddingLeft: 16 }}>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
) : '–')];
// The admin panel's name for the plan, or the tier's own ("PRO" -> "Pro").
const planName = (p) => p.display_name || p.tier.charAt(0) + p.tier.slice(1).toLowerCase();

function PricingSection() {
  const { user } = useAuth();
  return user.beta ? <BetaNotice /> : <PaidPricingSection />;
}

function PaidPricingSection() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [plans, , error] = useResource(plansApi.list);
  const [busy, setBusy] = useState(null);

  if (error) return <div className="banner banner-error">{error}</div>;
  if (!plans) return <Loader label="Loading plans…" />;

  // Plans the admin has stopped offering are hidden, except the one the doctor is already on.
  const sorted = plans
    .filter((p) => p.available !== false || p.tier === user.plan_tier)
    .sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
  const current = TIER_ORDER.indexOf(user.plan_tier);
  const recommended = user.plan_tier === 'PRO' || !sorted.some((p) => p.tier === 'PRO') ? null : 'PRO';
  const rows = sorted.some((p) => p.features?.length) ? [...PLAN_ROWS, FEATURES_ROW] : PLAN_ROWS;

  const choose = async (tier) => {
    setBusy(tier);
    try {
      const res = await plansApi.checkout(tier);
      if (res.checkout_url) {
        window.location.assign(res.checkout_url);
        return;
      }
      await refreshUser();
      toast(`Your ${tier.charAt(0) + tier.slice(1).toLowerCase()} plan is now active.`);
      navigate('/settings/billing');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <p className="body">Billed monthly in INR.</p>
      <div className="list-card plans-table card-shadow">
        <div className="plans-grid" style={{ gridTemplateColumns: `1.3fr repeat(${sorted.length}, 1fr)` }}>
          <div className="plan-head" style={{ justifyContent: 'flex-end' }}>
            <span className="kicker">Compare plans</span>
            <span className="fine">Monthly, INR</span>
          </div>
          {sorted.map((p) => (
            <div key={p.tier} className={`plan-head plan-col ${p.tier === recommended ? 'recommended' : ''}`}>
              <span className="plan-name">{planName(p)}</span>
              {p.tier === user.plan_tier && <span className="badge-solid badge-cur">CURRENT</span>}
              {p.tier === recommended && <span className="badge-solid badge-rec">RECOMMENDED</span>}
              <span className="plan-price">{formatInr(p.price_inr)}<small>/month</small></span>
            </div>
          ))}
          {rows.map(([label, value]) => (
            <PlanRow key={label} label={label} plans={sorted} value={value} recommended={recommended} />
          ))}
          <div />
          {sorted.map((p) => {
            const isCurrent = p.tier === user.plan_tier;
            const higher = TIER_ORDER.indexOf(p.tier) > current;
            return (
              <div key={p.tier} className={`plan-col ${p.tier === recommended ? 'recommended' : ''}`} style={{ padding: 16 }}>
                <button
                  className={`btn btn-block ${isCurrent ? 'btn-secondary' : 'btn-primary'}`}
                  disabled={isCurrent || busy !== null}
                  onClick={() => choose(p.tier)}
                >
                  {isCurrent ? 'Current plan' : busy === p.tier ? 'Processing…' : higher ? `Upgrade to ${planName(p)}` : 'Choose plan'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function PlanRow({ label, plans, value, recommended }) {
  return (
    <>
      <div className="plan-label">{label}</div>
      {plans.map((p) => (
        <div key={p.tier} className={`plan-col ${p.tier === recommended ? 'recommended' : ''}`}>{value(p)}</div>
      ))}
    </>
  );
}

// Change password: the current one, then the new one twice. Other sessions are signed out.
function ChangePasswordForm() {
  const toast = useToast();
  const blank = { current: '', next: '', confirm: '' };
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const problem = passwordProblem(form.next);
    if (problem) return setError(problem);
    if (form.next !== form.confirm) return setError("The new passwords don't match.");
    setSaving(true);
    setError('');
    try {
      await authApi.changePassword(form.current, form.next);
      setForm(blank);
      toast('Password changed. Your other sessions were signed out.');
    } catch (err) {
      setError(errorMessage(err, 'The password could not be changed'));
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  return (
    <form className="card form" onSubmit={save}>
      <Field label="Current password">
        <input className="input" type="password" autoComplete="current-password" value={form.current} onChange={set('current')} required />
      </Field>
      <Field label="New password" hint={PASSWORD_RULE}>
        <input className="input" type="password" autoComplete="new-password" maxLength={PASSWORD_MAX} value={form.next} onChange={set('next')} required />
      </Field>
      <Field label="Confirm new password">
        <input className="input" type="password" autoComplete="new-password" maxLength={PASSWORD_MAX} value={form.confirm} onChange={set('confirm')} required />
      </Field>
      {error && <div className="banner banner-error">{error}</div>}
      <button className="btn btn-primary btn-block btn-md" disabled={saving || !form.current || !form.next || !form.confirm}>
        {saving ? 'Saving…' : 'Change password'}
      </button>
    </form>
  );
}

function SecuritySection() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [sessions, setSessions] = useState(null);
  // Turning two-factor off asks for the current password first.
  const [confirmOff, setConfirmOff] = useState(false);
  const [password, setPassword] = useState('');
  const [offBusy, setOffBusy] = useState(false);
  const [offError, setOffError] = useState('');

  useEffect(() => {
    usersApi.sessions().then(setSessions).catch(() => setSessions([]));
  }, []);

  const toggle = async (key, label, on) => {
    try {
      setUser(await usersApi.updateSecurity({ [key]: on }));
      toast(`${label} turned ${on ? 'on' : 'off'}.`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const closeConfirmOff = () => {
    setConfirmOff(false);
    setPassword('');
    setOffError('');
  };

  const turnTwoFactorOff = async (e) => {
    e.preventDefault();
    setOffBusy(true);
    setOffError('');
    try {
      setUser(await usersApi.updateSecurity({ two_factor_enabled: false, current_password: password }));
      closeConfirmOff();
      toast('Two-factor authentication turned off.');
    } catch (err) {
      setOffError(errorMessage(err));
    } finally {
      setOffBusy(false);
    }
  };

  const revoke = async (id) => {
    try {
      await usersApi.revokeSession(id);
      setSessions((list) => list.map((s) => (s.id === id ? { ...s, revoked: true } : s)));
      toast('Session signed out.');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const active = sessions?.filter((s) => !s.revoked) || [];

  return (
    <>
      <div className="list-card">
        <ToggleRow label="Two-factor authentication" meta={`Email a 6-digit code to ${user.email} at every sign-in`} on={user.two_factor_enabled}
          onChange={(on) => (on ? toggle('two_factor_enabled', 'Two-factor authentication', true) : setConfirmOff(true))} />
      </div>
      {confirmOff && user.two_factor_enabled && (
        <form className="card form" onSubmit={turnTwoFactorOff}>
          <Field label="Current password" hint="Enter your password to turn off two-factor authentication.">
            <input className="input" type="password" autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} autoFocus required />
          </Field>
          {offError && <div className="banner banner-error">{offError}</div>}
          <button className="btn btn-primary btn-block btn-md" disabled={offBusy || !password}>
            {offBusy ? 'Turning off…' : 'Turn off two-factor'}
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={closeConfirmOff}>Cancel</button>
        </form>
      )}
      <span className="kicker mt-8">Password</span>
      <ChangePasswordForm />
      <span className="kicker mt-8">Active sessions</span>
      <div className="list-card">
        {!sessions && <Loader label="Loading…" size={72} />}
        {sessions && active.length === 0 && <p className="fine" style={{ padding: 16 }}>No active sessions.</p>}
        {active.map((s) => (
          <div key={s.id} className="setting-row" style={{ cursor: 'default' }}>
            <div>
              <span className="setting-label">{s.device_label}</span>
              <span className="setting-meta">Signed in {relativeTime(s.created_at)}</span>
            </div>
            <button className="btn btn-xs btn-secondary" onClick={() => revoke(s.id)}>Sign out</button>
          </div>
        ))}
      </div>
      <p className="fine">GreyMatter never stores patient data.</p>
    </>
  );
}

function AppSection() {
  return (
    <PrefsSection
      render={(prefs, patch) => {
        const app = prefs.app_preferences || {};
        const update = (fields, message) => patch({ app_preferences: { ...app, ...fields } }, message);
        return (
          <>
            <div className="card form">
              <div>
                <span className="label label-chips">Theme</span>
                <div className="row gap-7">
                  {['light', 'dark', 'system'].map((t) => (
                    <button key={t} className={`tab-sq ${app.theme === t ? 'on' : ''}`}
                      onClick={() => update({ theme: t }, 'Theme saved.')}>
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="label label-chips">Autoplay video</span>
                <div className="row gap-7 wrap">
                  {[['always', 'Always'], ['wifi_only', 'Wi-Fi only'], ['never', 'Never']].map(([v, l]) => (
                    <button key={v} className={`tab-sq ${app.autoplay_video === v ? 'on' : ''}`}
                      onClick={() => update({ autoplay_video: v }, 'Autoplay saved.')}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="list-card">
              <ToggleRow label="Large text" meta="Accessibility" on={!!app.large_text}
                onChange={(on) => update({ large_text: on }, `Large text turned ${on ? 'on' : 'off'}.`)} />
              <ToggleRow label="Offline drafts" meta="Sync on reconnect" on={!!app.offline_drafts}
                onChange={(on) => update({ offline_drafts: on }, `Offline drafts turned ${on ? 'on' : 'off'}.`)} />
            </div>
          </>
        );
      }}
    />
  );
}

const SECTIONS = {
  profile: ['Profile', ProfileSection],
  specialization: ['Specialization', SpecializationSection],
  languages: ['Preferred languages', LanguagesSection],
  content: ['Content preferences', ContentSection],
  brand: ['Brand preferences', BrandSection],
  notifications: ['Notifications', NotificationsSection],
  billing: ['Plan & billing', BillingSection],
  pricing: ['Plans & pricing', PricingSection],
  security: ['Security', SecuritySection],
  app: ['App preferences', AppSection],
};

export default function SettingsSection() {
  const { section } = useParams();
  const navigate = useNavigate();
  const entry = SECTIONS[section];
  if (!entry) return <Navigate to="/settings" replace />;
  const [title, Body] = entry;

  return (
    <Layout
      kicker={section === 'pricing' ? 'Subscription' : 'Settings'}
      title={title}
      onBack={() => navigate(section === 'pricing' ? -1 : '/settings')}
    >
      <Body />
    </Layout>
  );
}

