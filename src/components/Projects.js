import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Layout from './Layout';
import { projectsApi } from '../api';
import { errorMessage } from '../api/client';
import { PROJECT_STATUSES, contentTypeLabel, relativeTime, statusClass } from '../lib/format';

export default function Projects() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter = PROJECT_STATUSES.includes(params.get('status')) ? params.get('status') : 'All';
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setProjects(null);
    setError('');
    projectsApi.list(filter === 'All' ? null : filter)
      .then(setProjects)
      .catch((e) => setError(errorMessage(e)));
  }, [filter]);

  const setFilter = (s) => setParams(s === 'All' ? {} : { status: s });

  return (
    <Layout kicker="All content" title="Projects" full>
      <div className="row gap-8 wrap">
        {['All', ...PROJECT_STATUSES].map((s) => (
          <button key={s} className={`chip chip-sm ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}>{s}</button>
        ))}
      </div>

      {error && <div className="banner banner-error">{error}</div>}
      {!projects && !error && <p className="fine">Loading projects…</p>}

      {projects?.length === 0 && (
        <div className="empty-box">
          <div className="card-title">{filter === 'All' ? 'No projects yet' : `No ${filter.toLowerCase()} projects`}</div>
          <p className="meta mt-6">Content you create will appear here as it moves through review.</p>
          <button className="btn btn-primary mt-14" onClick={() => navigate('/create')}>Create content</button>
        </div>
      )}

      {projects?.map((p) => (
        <button key={p.id} className="project-card" onClick={() => navigate(`/projects/${p.id}`)}>
          <div className="card-head">
            <h3 className="project-name">{p.name}</h3>
            <span className={statusClass(p.status)}>{p.status}</span>
          </div>
          <p className="meta mt-6" style={{ color: 'var(--ink-3)' }}>{p.topic}</p>
          <div className="row gap-7 wrap mt-10">
            <span className="tag">{contentTypeLabel(p.content_type)}</span>
            <span className="tag">{p.language}</span>
            <span className="tag tag-muted">{relativeTime(p.updated_at)}</span>
          </div>
        </button>
      ))}
    </Layout>
  );
}
