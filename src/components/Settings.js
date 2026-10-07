import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from './Layout';
import { useAuth } from '../context/AuthContext';
import { notificationsApi, plansApi, settingsApi } from '../api';
import { errorMessage } from '../api/client';
import { contentTypeLabel } from '../lib/format';
import Avatar from './Avatar';
import { ChevronRightIcon } from './Icons';

export const formatInr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export default function Settings() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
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
    ['brand', 'Brand preferences', [user.logo_url ? `${user.clinic_name || 'Clinic'} lockup` : 'Logo not uploaded', brand.palette].filter(Boolean).join(' · ')],
    ['notifications', 'Notifications', notifs && (channels.length ? channels.join(', ').replace(/^./, (c) => c.toUpperCase()) : 'All off')],
    ['billing', 'Plan & billing', `${user.plan_tier}${price !== undefined ? ` · ${formatInr(price)}/month` : ''}`],
    ['security', 'Security', `Passcode lock ${user.passcode_lock_enabled ? 'on' : 'off'} · 2FA ${user.two_factor_enabled ? 'on' : 'off'}`],
    ['app', 'App preferences', prefs && `${app.theme === 'dark' ? 'Dark' : 'Light'} theme · large text ${app.large_text ? 'on' : 'off'}`],
  ];

  return (
    <Layout kicker="Account" title="Settings">
      <section className="card row gap-10" style={{ gap: 13 }}>
        <Avatar user={user} className="avatar-lg" />
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="card-title" style={{ fontSize: 16 }}>{user.name}</div>
          <div className="meta" style={{ marginTop: 2 }}>
            {[user.specialization, user.credential, city].filter(Boolean).join(' · ')}
          </div>
        </div>
        <span className="pill pill-plan" style={{ padding: '5px 10px', fontSize: 11.5 }}>{user.plan_tier}</span>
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
      <p className="fine center">MedScribe web · connected to the MedScribe API</p>
    </Layout>
  );
}
