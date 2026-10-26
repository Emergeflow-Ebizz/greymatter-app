import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import Avatar from '../components/Avatar';
import Dialog from '../components/Dialog';
import { CallsTable, FeatureTable, Section, StatTiles } from '../components/UsageTables';
import { useToast } from '../context/ToastContext';
import { api } from '../api';
import { errorMessage } from '../api/client';
import { PLAN_TIERS, formatDate, formatNumber, relativeTime, tierLabel } from '../lib/format';

function Meter({ label, used, limit }) {
  const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className="mt-14">
      <div className="meter-label">
        <span>{label}</span>
        <span>{formatNumber(used)} of {formatNumber(limit)}</span>
      </div>
      <div className="meter"><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

function DeactivateDialog({ user, busy, onConfirm, onClose }) {
  return (
    <Dialog onClose={onClose} label="Deactivate account">
      <span className="kicker kicker-brand">Account access</span>
      <h3 className="dialog-title">Deactivate {user.name}?</h3>
      <p className="body mt-10">
        They won't be able to sign in or generate content until you reactivate the account. Their projects and data are kept.
      </p>
      <button className="btn btn-danger btn-block mt-16" disabled={busy} onClick={onConfirm}>
        {busy ? 'Deactivating…' : 'Deactivate account'}
      </button>
      <button className="btn btn-ghost btn-block" onClick={onClose}>Cancel</button>
    </Dialog>
  );
}

export default function UserDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [usage, setUsage] = useState(null);
  const [plan, setPlan] = useState('');
  const [busy, setBusy] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.user(id).then((u) => { setUser(u); setPlan(u.plan_tier); }).catch((e) => setError(errorMessage(e)));
    api.aiUsage({ days: 30, user_id: id }).then(setUsage).catch(() => {});
  }, [id]);

  const save = async (fields, message) => {
    setBusy(Object.keys(fields)[0]);
    try {
      const updated = await api.updateUser(id, fields);
      setUser(updated);
      setPlan(updated.plan_tier);
      toast(message);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy('');
      setConfirming(false);
    }
  };

  const back = () => navigate('/users');

  if (!user) {
    return (
      <Layout kicker="User management" title="Doctor" onBack={back}>
        {error ? <div className="banner banner-error">{error}</div> : <p className="fine">Loading…</p>}
      </Layout>
    );
  }

  return (
    <Layout kicker="User management" title={user.name} onBack={back}>
      <section className="card row gap-14 wrap">
        <Avatar user={user} className="avatar-lg" />
        <div className="grow">
          <h2 className="card-title-lg">{user.name}</h2>
          <p className="meta">{[user.email, user.phone].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="row gap-8">
          <span className={`pill pill-${user.plan_tier}`}>{tierLabel(user.plan_tier)}</span>
          <span className={`pill ${user.is_active ? 'pill-active' : 'pill-inactive'}`}>{user.is_active ? 'Active' : 'Deactivated'}</span>
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Profile</h2>
          <div className="mt-10">
            {[
              ['Specialization', user.specialization],
              ['Credential', user.credential],
              ['Registration no.', user.registration_number],
              ['Clinic', user.clinic_name],
              ['Clinic address', user.clinic_address],
              ['Projects', formatNumber(user.project_count)],
              ['2FA', user.two_factor_enabled ? 'On' : 'Off'],
              ['Joined', formatDate(user.created_at)],
              ['Last active', relativeTime(user.last_active_at)],
            ].map(([k, v]) => (
              <div key={k} className="kv"><span>{k}</span><b>{v || 'Not set'}</b></div>
            ))}
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Plan and access</h2>
          <p className="meta">Change this doctor's plan or turn their account off.</p>

          <label className="label mt-16" htmlFor="plan">Plan</label>
          <div className="row gap-8">
            <select id="plan" className="select" style={{ height: 44 }} value={plan} onChange={(e) => setPlan(e.target.value)}>
              {PLAN_TIERS.map((t) => <option key={t} value={t}>{tierLabel(t)}</option>)}
            </select>
            <button
              className="btn btn-primary"
              disabled={plan === user.plan_tier || busy === 'plan_tier'}
              onClick={() => save({ plan_tier: plan }, `Plan changed to ${tierLabel(plan)}.`)}
            >
              {busy === 'plan_tier' ? 'Saving…' : 'Save'}
            </button>
          </div>

          <Meter label="Credits this month" used={user.credits_used} limit={user.credits_limit} />
          <Meter label="Images this month" used={user.images_used} limit={user.images_limit} />

          <div className="mt-16">
            {user.is_active ? (
              <button className="btn btn-danger-outline btn-block" onClick={() => setConfirming(true)}>Deactivate account</button>
            ) : (
              <button
                className="btn btn-approve btn-block"
                disabled={busy === 'is_active'}
                onClick={() => save({ is_active: true }, 'Account reactivated.')}
              >
                {busy === 'is_active' ? 'Reactivating…' : 'Reactivate account'}
              </button>
            )}
          </div>
        </section>
      </div>

      <div>
        <span className="kicker">AI usage, last 30 days</span>
      </div>
      <StatTiles totals={usage?.totals} />
      <Section title="By feature" sub="Which AI features this doctor used.">
        <FeatureTable byFeature={usage?.by_feature} hideUnused />
      </Section>
      <Section title="Recent AI calls" sub="Latest requests to the AI provider for this doctor.">
        <CallsTable calls={usage?.recent} showUser={false} />
      </Section>

      {confirming && (
        <DeactivateDialog
          user={user}
          busy={busy === 'is_active'}
          onConfirm={() => save({ is_active: false }, 'Account deactivated.')}
          onClose={() => setConfirming(false)}
        />
      )}
    </Layout>
  );
}
