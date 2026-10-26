import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import Avatar from '../components/Avatar';
import { SearchIcon } from '../components/Icons';
import { api } from '../api';
import { errorMessage } from '../api/client';
import { PLAN_TIERS, compactNumber, formatDate, formatNumber, relativeTime, tierLabel } from '../lib/format';

const PAGE_SIZE = 20;
const STATUS_FILTERS = [['', 'All'], ['active', 'Active'], ['inactive', 'Deactivated']];

export default function Users() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '';
  const status = params.get('status') || '';
  const plan = params.get('plan') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [query, setQuery] = useState(search);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Filters live in the URL, so a filtered list can be bookmarked or shared.
  const update = useCallback((changes) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, String(v)) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    return next;
  }, { replace: true }), [setParams]);

  // Search as you type, without a request per keystroke.
  useEffect(() => {
    if (query.trim() === search) return undefined;
    const t = setTimeout(() => update({ q: query.trim() }), 300);
    return () => clearTimeout(t);
  }, [query, search, update]);

  useEffect(() => {
    let live = true;
    setError('');
    api.users({
      search: search || undefined,
      is_active: status ? status === 'active' : undefined,
      plan_tier: plan || undefined,
      page,
      page_size: PAGE_SIZE,
    })
      .then((r) => live && setResult(r))
      .catch((e) => live && setError(errorMessage(e)));
    return () => { live = false; };
  }, [search, status, plan, page]);

  const total = result?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const open = (u) => navigate(`/users/${u.id}`);

  return (
    <Layout kicker="User management" title="Doctors">
      <div className="card filters">
        <label className="search">
          <SearchIcon width={17} height={17} />
          <input
            className="input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email, phone or clinic"
            aria-label="Search users"
          />
        </label>
        <div className="row gap-8 wrap">
          {STATUS_FILTERS.map(([value, label]) => (
            <button key={label} className={`chip ${status === value ? 'on' : ''}`} onClick={() => update({ status: value })}>
              {label}
            </button>
          ))}
        </div>
        <select className="select" value={plan} onChange={(e) => update({ plan: e.target.value })} aria-label="Plan">
          <option value="">All plans</option>
          {PLAN_TIERS.map((t) => <option key={t} value={t}>{tierLabel(t)}</option>)}
        </select>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      <section className="list-card">
        <div className="section-head">
          <div>
            <h2 className="card-title">{result ? `${formatNumber(total)} doctor${total === 1 ? '' : 's'}` : 'Doctors'}</h2>
            <p className="meta">Newest sign-ups first. AI tokens cover the last 30 days.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Specialization</th>
                <th>Plan</th>
                <th>Status</th>
                <th className="num">Projects</th>
                <th className="num">AI tokens (30d)</th>
                <th>Joined</th>
                <th>Last active</th>
              </tr>
            </thead>
            <tbody>
              {!result && !error && <tr><td className="empty-cell" colSpan={8}>Loading doctors…</td></tr>}
              {result?.items.length === 0 && <tr><td className="empty-cell" colSpan={8}>No doctors match these filters.</td></tr>}
              {result?.items.map((u) => (
                <tr key={u.id} className="clickable" tabIndex={0} onClick={() => open(u)} onKeyDown={(e) => e.key === 'Enter' && open(u)}>
                  <td>
                    <div className="cell-user">
                      <Avatar user={u} className="avatar-sm" />
                      <div>
                        <span className="cell-strong">{u.name}</span>
                        <span className="cell-sub">{u.email}</span>
                      </div>
                    </div>
                  </td>
                  <td>{u.specialization || 'Not set'}</td>
                  <td><span className={`pill pill-${u.plan_tier}`}>{tierLabel(u.plan_tier)}</span></td>
                  <td>
                    <span className={`pill ${u.is_active ? 'pill-active' : 'pill-inactive'}`}>
                      {u.is_active ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="num">{formatNumber(u.project_count)}</td>
                  <td className="num">{compactNumber(u.tokens_30d)}</td>
                  <td>{formatDate(u.created_at)}</td>
                  <td>{relativeTime(u.last_active_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {total > PAGE_SIZE && (
          <div className="pager">
            <span className="fine">
              Showing {formatNumber((page - 1) * PAGE_SIZE + 1)} to {formatNumber(Math.min(page * PAGE_SIZE, total))} of {formatNumber(total)}
            </span>
            <div className="row gap-8">
              <button className="btn btn-secondary btn-xs" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>Previous</button>
              <button className="btn btn-secondary btn-xs" disabled={page >= pages} onClick={() => update({ page: page + 1 })}>Next</button>
            </div>
          </div>
        )}
      </section>
    </Layout>
  );
}
