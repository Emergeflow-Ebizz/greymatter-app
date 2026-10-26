import { useNavigate } from 'react-router-dom';
import {
  compactNumber, featureInfo, featureRows, formatDateTime, formatNumber, formatUsd, percent, totalTokens,
} from '../lib/format';

export function Section({ title, sub, right, children }) {
  return (
    <section className="list-card">
      <div className="section-head">
        <div>
          <h2 className="card-title">{title}</h2>
          {sub && <p className="meta">{sub}</p>}
        </div>
        {right}
      </div>
      <div className="table-wrap">{children}</div>
    </section>
  );
}

function EmptyRow({ cols, text }) {
  return <tr><td className="empty-cell" colSpan={cols}>{text}</td></tr>;
}

export function StatTiles({ totals }) {
  const t = totals || {};
  const total = totalTokens(t);
  const tiles = [
    ['AI calls', compactNumber(t.calls), t.errors ? `${formatNumber(t.errors)} failed (${percent(t.errors, t.calls)})` : 'No failed calls'],
    ['Input tokens', compactNumber(t.input_tokens), 'Prompts sent to the model'],
    ['Output tokens', compactNumber(t.output_tokens), 'Text the model generated'],
    ['Total tokens', compactNumber(total), t.calls ? `${formatNumber(Math.round(total / t.calls))} per call` : 'No calls yet'],
    ['Images', compactNumber(t.images), 'From the image model'],
    ['Est. cost', formatUsd(t.cost_usd), 'As reported by the backend'],
  ];
  return (
    <div className="stat-grid">
      {tiles.map(([label, value, sub]) => (
        <div key={label} className="stat">
          <span className="kicker">{label}</span>
          <div className="stat-value">{value}</div>
          <div className="stat-sub">{sub}</div>
        </div>
      ))}
    </div>
  );
}

// One row per AI-backed endpoint, including ones with no calls in the period.
export function FeatureTable({ byFeature, hideUnused = false }) {
  const rows = featureRows(byFeature).filter((r) => !hideUnused || r.calls > 0);
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>AI feature</th>
          <th>Endpoint</th>
          <th className="num">Calls</th>
          <th className="num">Input tokens</th>
          <th className="num">Output tokens</th>
          <th className="num">Images</th>
          <th className="num">Est. cost</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && <EmptyRow cols={7} text="No AI calls in this period." />}
        {rows.map((r) => {
          const info = featureInfo(r.feature);
          return (
            <tr key={r.feature}>
              <td>
                <span className="cell-strong">{info.label}</span>
                <span className="cell-sub">{info.usedIn}</span>
              </td>
              <td className="cell-wrap">
                {info.endpoint && <span className="code">{info.endpoint}</span>}
                <span className="cell-sub">{[info.operations.join(', '), info.credits].filter(Boolean).join(' · ')}</span>
              </td>
              <td className="num">{formatNumber(r.calls)}</td>
              <td className="num">{formatNumber(r.input_tokens)}</td>
              <td className="num">{formatNumber(r.output_tokens)}</td>
              <td className="num">{formatNumber(r.images)}</td>
              <td className="num">{formatUsd(r.cost_usd)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ModelTable({ byModel = [] }) {
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>Model</th>
          <th className="num">Calls</th>
          <th className="num">Input tokens</th>
          <th className="num">Output tokens</th>
          <th className="num">Images</th>
          <th className="num">Failed</th>
          <th className="num">Est. cost</th>
        </tr>
      </thead>
      <tbody>
        {byModel.length === 0 && <EmptyRow cols={7} text="No AI calls in this period." />}
        {byModel.map((r) => (
          <tr key={r.model}>
            <td><span className="code">{r.model}</span></td>
            <td className="num">{formatNumber(r.calls)}</td>
            <td className="num">{formatNumber(r.input_tokens)}</td>
            <td className="num">{formatNumber(r.output_tokens)}</td>
            <td className="num">{formatNumber(r.images)}</td>
            <td className="num">{formatNumber(r.errors)}</td>
            <td className="num">{formatUsd(r.cost_usd)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TopUsersTable({ rows = [] }) {
  const navigate = useNavigate();
  const open = (r) => navigate(`/users/${r.user_id}`);
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>Doctor</th>
          <th className="num">Calls</th>
          <th className="num">Input tokens</th>
          <th className="num">Output tokens</th>
          <th className="num">Total tokens</th>
          <th className="num">Est. cost</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && <EmptyRow cols={6} text="No AI calls in this period." />}
        {rows.map((r) => (
          <tr key={r.user_id} className="clickable" tabIndex={0} onClick={() => open(r)} onKeyDown={(e) => e.key === 'Enter' && open(r)}>
            <td>
              <span className="cell-strong">{r.name}</span>
              <span className="cell-sub">{r.email}</span>
            </td>
            <td className="num">{formatNumber(r.calls)}</td>
            <td className="num">{formatNumber(r.input_tokens)}</td>
            <td className="num">{formatNumber(r.output_tokens)}</td>
            <td className="num cell-strong">{formatNumber(totalTokens(r))}</td>
            <td className="num">{formatUsd(r.cost_usd)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CallsTable({ calls = [], showUser = true }) {
  const cols = showUser ? 10 : 9;
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>Time</th>
          {showUser && <th>Doctor</th>}
          <th>Feature</th>
          <th>Operation</th>
          <th>Model</th>
          <th className="num">Input</th>
          <th className="num">Output</th>
          <th className="num">Images</th>
          <th className="num">Latency</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {calls.length === 0 && <EmptyRow cols={cols} text="No AI calls in this period." />}
        {calls.map((c) => (
          <tr key={c.id}>
            <td>{formatDateTime(c.created_at)}</td>
            {showUser && <td className="cell-strong">{c.user_name}</td>}
            <td>{featureInfo(c.feature).label}</td>
            <td><span className="code">{c.operation}</span></td>
            <td>{c.model}</td>
            <td className="num">{formatNumber(c.input_tokens)}</td>
            <td className="num">{formatNumber(c.output_tokens)}</td>
            <td className="num">{formatNumber(c.images)}</td>
            <td className="num">{(c.latency_ms / 1000).toFixed(1)} s</td>
            <td><span className={`pill pill-${c.status}`}>{c.status === 'error' ? 'Failed' : 'OK'}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
