import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from './Layout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { notificationsApi, plansApi, settingsApi, usersApi } from '../api';
import { errorMessage } from '../api/client';
import { contentTypeLabel, initials } from '../lib/format';
import { chosenColours } from '../lib/studioDesign';
import { ChevronRightIcon, ImageIcon, PencilIcon } from './Icons';

export const formatInr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// A profile image that opens the file picker when clicked; hovering (or keyboard focus)
// shows a pencil over a translucent veil.
function EditableImage({ kind, src, fallback, label, busy, onPick }) {
  const input = useRef(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);

  return (
    <>
      <button type="button" className={`edit-image ${kind} ${busy ? 'busy' : ''}`} title={`Change ${label}`}
        aria-label={`Change ${label}`} disabled={busy} onClick={() => input.current?.click()}>
        {src && !broken ? <img src={src} alt="" onError={() => setBroken(true)} /> : <span className="edit-image-empty">{fallback}</span>}
        <span className="edit-image-veil" aria-hidden="true">
          {busy ? <span className="edit-image-busy">Uploading…</span> : <PencilIcon width={kind === 'logo' ? 18 : 20} height={kind === 'logo' ? 18 : 20} strokeWidth={2} />}
        </span>
      </button>
      <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} hidden aria-label={`Choose a new ${label}`}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          if (picked) onPick(picked);
        }} />
    </>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, setUser, logout } = useAuth();
  const [uploading, setUploading] = useState(null);
  const [prefs, setPrefs] = useState(null);
  const [notifs, setNotifs] = useState(null);
  const [plans, setPlans] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    settingsApi.get().then(setPrefs).catch((e) => setError(errorMessage(e)));
    notificationsApi.settings().then(setNotifs).catch(() => {});
    plansApi.list().then(setPlans).catch(() => {});
  }, []);

  if (!user) return null;

  const upload = async (kind, file) => {
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error('Choose a PNG, JPEG or WEBP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Images must be smaller than 5MB.');
      return;
    }
    setUploading(kind);
    try {
      setUser(await (kind === 'logo' ? usersApi.uploadLogo(file) : usersApi.uploadPhoto(file)));
      toast(kind === 'logo' ? 'Clinic logo updated.' : 'Profile photo updated.');
    } catch (e) {
      toast.error(`Upload failed: ${errorMessage(e)}`);
    } finally {
      setUploading(null);
    }
  };

  const city = (user.clinic_address || '').split(',').pop().replace(/\d/g, '').trim();
  const price = plans.find((p) => p.tier === user.plan_tier)?.price_inr;
  const channels = notifs
    ? [notifs.push_enabled && 'Push', notifs.email_enabled && 'email', notifs.in_app_enabled && 'in-app'].filter(Boolean)
    : [];
  const brand = prefs?.brand_preferences || {};
  const app = prefs?.app_preferences || {};

  const rows = [
    ['profile', 'Profile', [user.name, user.credential].filter(Boolean).join(' · ')],
    ['specialization', 'Specialization', user.specialization || 'Not set'],
    ['languages', 'Preferred languages', prefs?.preferred_languages?.join(', ')],
    ['content', 'Content preferences', prefs && `${contentTypeLabel(prefs.default_content_type)}-first · ${prefs.default_tone.toLowerCase()} tone`],
    ['brand', 'Brand preferences', [user.logo_url ? `${user.clinic_name || 'Clinic'} lockup` : 'Logo not uploaded', chosenColours(brand).length ? 'Your colours' : brand.palette].filter(Boolean).join(' · ')],
    ['notifications', 'Notifications', notifs && (channels.length ? channels.join(', ').replace(/^./, (c) => c.toUpperCase()) : 'All off')],
    ['billing', 'Plan & billing', user.beta ? 'Disabled for beta testers'
      : `${user.plan_tier}${price !== undefined ? ` · ${formatInr(price)}/month` : ''}`],
    // The passcode (app) lock is a mobile-app setting, so the web shows only 2FA.
    ['security', 'Security', `Two-factor authentication ${user.two_factor_enabled ? 'on' : 'off'}`],
    ['app', 'App preferences', prefs && `${app.theme === 'dark' ? 'Dark' : 'Light'} theme · large text ${app.large_text ? 'on' : 'off'}`],
  ];

  return (
    <Layout kicker="Account" title="Settings">
      <section className="card profile-head">
        <EditableImage kind="photo" label="profile photo" src={user.photo_url} fallback={initials(user.name)}
          busy={uploading === 'photo'} onPick={(f) => upload('photo', f)} />
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="card-title" style={{ fontSize: 16 }}>{user.name}</div>
          <div className="meta" style={{ marginTop: 2 }}>
            {[user.specialization, user.credential, city].filter(Boolean).join(' · ')}
          </div>
          <span className="pill pill-plan profile-plan">{user.beta ? 'BETA' : user.plan_tier}</span>
        </div>
        <EditableImage kind="logo" label="clinic logo" src={user.logo_url}
          fallback={<><ImageIcon width={18} height={18} /><span>Add logo</span></>}
          busy={uploading === 'logo'} onPick={(f) => upload('logo', f)} />
      </section>

      {error && <div className="banner banner-error">{error}</div>}

      <div className="list-card">
        {rows.map(([key, label, meta]) => (
          <button key={key} className="setting-row" onClick={() => navigate(`/settings/${key}`)}>
            <div>
              <span className="setting-label">{label}</span>
              <span className="setting-meta">{meta || ' '}</span>
            </div>
            <ChevronRightIcon width={18} height={18} strokeWidth={2} />
          </button>
        ))}
      </div>

      <button className="btn btn-danger-outline btn-block" onClick={() => { logout(); navigate('/login'); }}>
        Sign out
      </button>
      <p className="fine center">GreyMatter web · connected to the GreyMatter API</p>
    </Layout>
  );
}
