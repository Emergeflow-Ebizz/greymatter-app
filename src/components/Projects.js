import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Layout from './Layout';
import ApprovalDialog from './ApprovalDialog';
import { projectsApi } from '../api';
import { errorMessage } from '../api/client';
import { PROJECT_STATUSES, leftAt, projectPath, projectTypesLabel, relativeTime, statusClass } from '../lib/format';
import { CheckIcon } from './Icons';
import Loader from './Loader';

// Several In Review projects (every asset ready) can go to the doctor in one approval email.
const canSend = (p) => p.status === 'In Review' && (p.assets || []).every((a) => a.status === 'ready');

export default function Projects() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter = PROJECT_STATUSES.includes(params.get('status')) ? params.get('status') : 'All';
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState('');
  // Selecting projects to send for approval: null when not selecting, else the chosen ids.
  const [picked, setPicked] = useState(null);
  const [sending, setSending] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setProjects(null);
    setError('');
    projectsApi.list(filter === 'All' ? null : filter)
      .then(setProjects)
      .catch((e) => setError(errorMessage(e)));
  }, [filter, version]);

  const setFilter = (s) => setParams(s === 'All' ? {} : { status: s });
  const sendable = (projects || []).filter(canSend);
  const selecting = picked !== null;
  const toggle = (id) => setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const chosen = sendable.filter((p) => picked?.includes(p.id));

  return (
    <Layout kicker="All content" title="Projects" full>
      <div className="row gap-8 wrap">
        {['All', ...PROJECT_STATUSES].map((s) => (
          <button key={s} className={`chip chip-sm ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}>{s}</button>
        ))}
      </div>

      {sendable.length > 0 && (
        <div className="select-bar">
          {selecting ? (
            <>
              <span className="grow fine">Pick the In Review projects to send to the doctor in one email.</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setPicked(null)}>Cancel</button>
              <button className="btn btn-primary btn-sm" disabled={!chosen.length} onClick={() => setSending(true)}>
                {chosen.length ? `Send ${chosen.length} for approval` : 'Send for approval'}
              </button>
            </>
          ) : (
            <>
              <span className="grow fine">{sendable.length} project{sendable.length === 1 ? ' is' : 's are'} ready for the doctor&apos;s approval.</span>
              <button className="btn btn-secondary btn-sm" onClick={() => setPicked([])}>Select for approval</button>
            </>
          )}
        </div>
      )}

      {error && <div className="banner banner-error">{error}</div>}
      {!projects && !error && <Loader label="Loading projects…" />}

      {projects?.length === 0 && (
        <div className="empty-box">
          <div className="card-title">{filter === 'All' ? 'No projects yet' : `No ${filter.toLowerCase()} projects`}</div>
          <p className="meta mt-6">Content you create will appear here as it moves through review.</p>
          <button className="btn btn-primary mt-14" onClick={() => navigate('/create')}>Create content</button>
        </div>
      )}

      {projects?.map((p) => {
        const selectable = selecting && canSend(p);
        const on = selectable && picked.includes(p.id);
        return (
          <button key={p.id} className={`project-card ${on ? 'on' : ''} ${selecting && !selectable ? 'dimmed' : ''}`}
            aria-pressed={selectable ? on : undefined}
            onClick={() => (selecting ? selectable && toggle(p.id) : navigate(projectPath(p)))}>
            <div className="card-head">
              {selectable && <span className="check-box project-check">{on && <CheckIcon width={13} height={13} strokeWidth={3} />}</span>}
              <h3 className="project-name grow">{p.name}</h3>
              <span className={statusClass(p.status)}>{p.status}</span>
            </div>
            <p className="meta mt-6" style={{ color: 'var(--ink-3)' }}>{p.topic}</p>
            <div className="row gap-7 wrap mt-10">
              {leftAt(p) && <span className="tag tag-left" title="Where you left it">Left at: {leftAt(p)}</span>}
              <span className="tag">{projectTypesLabel(p)}</span>
              <span className="tag">{p.language}</span>
              <span className="tag tag-muted">{relativeTime(p.updated_at)}</span>
            </div>
          </button>
        );
      })}

      {sending && (
        <ApprovalDialog projects={chosen} onClose={() => setSending(false)}
          onSent={() => { setSending(false); setPicked(null); setVersion((v) => v + 1); }} />
      )}
    </Layout>
  );
}
