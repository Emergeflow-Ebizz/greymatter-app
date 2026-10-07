import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from './Layout';
import { useToast } from '../context/ToastContext';
import { projectsApi } from '../api';
import { errorMessage } from '../api/client';
import { contentTypeLabel, relativeTime, statusClass } from '../lib/format';
import { CheckIcon } from './Icons';

const ASSET_LABELS = {
  carousel: 'Carousel', reel: 'Reel', script: 'Video script', images: 'Images', post: 'Post', caption: 'Caption',
};

const DESTINATIONS = [
  {
    value: 'instagram',
    label: 'Instagram',
    icon: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" /></>,
  },
  {
    value: 'facebook',
    label: 'Facebook',
    icon: <><path d="M14.5 8.5h2.2M14.5 8.5V7.2A2.2 2.2 0 0 1 16.7 5h1.3" /><path d="M14.5 8.5V21" /><path d="M11 12.5h6" /><rect x="3" y="3" width="18" height="18" rx="5" opacity=".35" /></>,
  },
];

const svgProps = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };

function AssetBody({ asset }) {
  const c = asset.content || {};
  if (asset.status !== 'ready') {
    return <div className="center" style={{ padding: 22 }}><div className="spinner" /><p className="fine">Generating…</p></div>;
  }
  if (c.slides) {
    return (
      <div className="slides">
        {c.slides.map((s, i) => (
          <div key={i} className="slide">
            <span className="kicker" style={{ color: 'inherit', opacity: 0.7 }}>Slide {i + 1}</span>
            <div><div className="slide-head">{s.heading}</div><div className="slide-body">{s.body}</div></div>
          </div>
        ))}
      </div>
    );
  }
  if (c.urls) return <div className="image-grid">{c.urls.map((url) => <img key={url} src={url} alt="" />)}</div>;
  if (c.beats) {
    return c.beats.map((b, i) => (
      <div key={i} className="beat">
        <span className="beat-time">{b.t}</span>
        <div><span className="kicker">{b.label}</span><div className="beat-text">{b.text}</div></div>
      </div>
    ));
  }
  if (c.caption) {
    return (
      <>
        <p className="caption-text">{c.caption}</p>
        <p className="hashtags">{(c.hashtags || []).map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}</p>
      </>
    );
  }
  return <p className="fine mt-8">No preview available for this asset.</p>;
}

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [project, setProject] = useState(null);
  const [tab, setTab] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [destinations, setDestinations] = useState(['instagram']);

  useEffect(() => {
    projectsApi.get(id).then(setProject).catch((e) => setError(errorMessage(e)));
  }, [id]);

  const run = async (key, call, success) => {
    setBusy(key);
    try {
      setProject(await call());
      if (success) toast(success);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const back = () => navigate('/projects');

  if (!project) {
    return (
      <Layout kicker="Project" title="Project details" onBack={back}>
        {error ? <div className="banner banner-error">{error}</div> : <p className="fine">Loading project…</p>}
      </Layout>
    );
  }

  const assets = project.assets || [];
  const active = assets.find((a) => a.key === tab) || assets[0];
  const allReady = assets.length > 0 && assets.every((a) => a.status === 'ready');
  const approved = ['Approved', 'Exported'].includes(project.status);
  const toggleDest = (value) =>
    setDestinations((list) => (list.includes(value) ? list.filter((d) => d !== value) : [...list, value]));
  const deviceOn = destinations.includes('device');
  const platforms = DESTINATIONS.filter((d) => destinations.includes(d.value)).map((d) => d.label);

  const doExport = () => {
    if (destinations.length === 0) {
      toast.error('Choose a platform or save to device first.');
      return;
    }
    const names = [...platforms, ...(deviceOn ? ['this device'] : [])].join(', ');
    run('export', () => projectsApi.export(project.id, destinations), `Exported to ${names}.`);
  };

  return (
    <Layout kicker="Project" title="Project details" onBack={back}>
      <section className="card">
        <div className="row gap-8">
          <span className={statusClass(project.status)}>{project.status}</span>
          <span className="fine">{relativeTime(project.updated_at)}</span>
        </div>
        <h2 className="card-title-lg" style={{ fontSize: 19 }}>{project.name}</h2>
        <p className="body mt-6">{project.topic}</p>
        <div className="mt-12">
          <div className="kv">Content type <b>{contentTypeLabel(project.content_type)}</b></div>
          <div className="kv">Language <b>{project.language}</b></div>
          <div className="kv">Audience <b>{project.audience}</b></div>
          <div className="kv">Tone <b>{project.tone}</b></div>
        </div>
      </section>

      <section className="card">
        <span className="kicker">Content strategy</span>
        <div className="strategy">{project.strategy_text}</div>
        {!project.strategy_approved && (
          <button
            className="btn btn-primary btn-block btn-md mt-14"
            disabled={busy === 'strategy'}
            onClick={() => run('strategy', () => projectsApi.approveStrategy(project.id), 'Assets generated.')}
          >
            {busy === 'strategy' ? 'Generating assets…' : 'Approve & generate assets'}
          </button>
        )}
      </section>

      {assets.length > 0 && (
        <section className="card">
          <div className="row gap-7 wrap">
            {assets.map((a) => (
              <button key={a.key} className={`tab-sq ${active?.key === a.key ? 'on' : ''}`} onClick={() => setTab(a.key)}>
                {ASSET_LABELS[a.key] || a.key}
              </button>
            ))}
          </div>
          <div className="mt-12">{active && <AssetBody asset={active} />}</div>
          {active && (
            <button
              className="btn btn-secondary btn-block btn-md mt-14"
              disabled={busy === `regen-${active.key}`}
              onClick={() => run(`regen-${active.key}`, () => projectsApi.regenerateAsset(project.id, active.key),
                `${ASSET_LABELS[active.key]} regenerated.`)}
            >
              {busy === `regen-${active.key}` ? 'Regenerating…' : 'Regenerate'}
            </button>
          )}
        </section>
      )}

      {project.strategy_approved && (
        <>
          <div className="banner banner-warn">Educational content only. Review clinical accuracy before publishing.</div>
          <button
            className={`check ${project.reviewed ? 'on' : ''}`}
            disabled={approved || busy === 'review'}
            onClick={() => run('review', () => projectsApi.review(project.id, !project.reviewed))}
          >
            <span className="check-box">{project.reviewed && <CheckIcon width={13} height={13} strokeWidth={3} />}</span>
            <div>
              <div className="row-title" style={{ lineHeight: 1.4 }}>I have reviewed this content for clinical accuracy</div>
              <div className="row-sub">
                {approved
                  ? 'This content is approved. Regenerating any asset reopens the review.'
                  : 'Approval unlocks only after you confirm the review.'}
              </div>
            </div>
          </button>
          <button
            className="btn btn-approve btn-block btn-lg"
            disabled={approved || !project.reviewed || !allReady || busy === 'approve'}
            onClick={() => run('approve', () => projectsApi.approve(project.id), 'Approved. Export is now available.')}
          >
            {approved ? 'Approved' : project.reviewed ? 'Approve content' : 'Approve (confirm review first)'}
          </button>
        </>
      )}

      {approved && (
        <section className="card" style={{ padding: '14px 16px 16px' }}>
          <span className="day-name">Export to</span>
          <div className="grid-2 mt-12">
            {DESTINATIONS.map((d) => (
              <button
                key={d.value}
                className={`toggle-tile ${destinations.includes(d.value) ? 'on' : ''}`}
                onClick={() => toggleDest(d.value)}
              >
                <svg {...svgProps}>{d.icon}</svg>
                {d.label}
              </button>
            ))}
          </div>
          <button className={`toggle-tile toggle-wide ${deviceOn ? 'on' : ''}`} onClick={() => toggleDest('device')}>
            <svg {...svgProps} width={20} height={20}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 19h16" /></svg>
            <div>
              <div className="row-title" style={{ fontSize: 13.5 }}>Save to device</div>
              <div className="row-sub" style={{ fontSize: 11.5 }}>PNG, PDF and caption .txt at full resolution</div>
            </div>
            <span style={{ fontWeight: 700 }}>{deviceOn ? 'ON' : 'OFF'}</span>
          </button>
          <p className="note" style={{ color: 'var(--muted)', marginTop: 11 }}>
            {platforms.length
              ? `Sized for ${platforms.join(', ')} on export.`
              : 'Pick a platform, or export the original files to your device.'}
          </p>
        </section>
      )}

      {approved && (
        <button className="btn btn-primary btn-block btn-lg" disabled={busy === 'export'} onClick={doExport}>
          {busy === 'export'
            ? 'Exporting…'
            : `Export assets · ${destinations.length} destination${destinations.length === 1 ? '' : 's'}`}
        </button>
      )}
    </Layout>
  );
}
