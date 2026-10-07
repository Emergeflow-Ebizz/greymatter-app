import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Layout from './Layout';
import Dialog from './Dialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { plansApi, projectsApi, settingsApi, templatesApi } from '../api';
import { errorMessage } from '../api/client';
import { AUDIENCES, CONTENT_TYPES, LANGUAGES, TONES, contentTypeLabel } from '../lib/format';
import { ChevronRightIcon, CloseIcon, ImageIcon } from './Icons';

const formatSize = (bytes) =>
  bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

function UpsellDialog({ name, detail, tier, onClose }) {
  const navigate = useNavigate();
  return (
    <Dialog onClose={onClose} label="Upgrade required">
      <span className="kicker kicker-brand">{tier} feature</span>
      <h3 className="dialog-title">“{name}” needs a {tier} plan</h3>
      <p className="body mt-8">
        {detail || 'Upgrading unlocks Hindi and Marathi output, higher generation limits and full Content Studio access.'}
      </p>
      <button className="btn btn-primary btn-block btn-md mt-16" onClick={() => navigate('/settings/pricing')}>View plans</button>
      <button className="btn btn-ghost btn-block" onClick={onClose}>Not now</button>
    </Dialog>
  );
}

function TemplatesDialog({ templates, contentType, selectedId, onPick, onClose }) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState(contentType);
  const shown = filter === 'All' ? templates : templates.filter((t) => t.category === filter);

  return (
    <Dialog onClose={onClose} wide label="Templates">
      <div className="card-head">
        <div>
          <span className="kicker kicker-brand">Library</span>
          <h3 className="dialog-title mt-4">Templates</h3>
        </div>
        <button className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close"><CloseIcon width={15} height={15} /></button>
      </div>
      <div className="row gap-8 wrap" style={{ margin: '14px 0' }}>
        {['All', ...CONTENT_TYPES.map((t) => t.value)].map((c) => (
          <button key={c} className={`chip chip-sm ${filter === c ? 'on' : ''}`} onClick={() => setFilter(c)}>
            {c === 'All' ? 'All' : contentTypeLabel(c)}
          </button>
        ))}
      </div>
      <div className="dialog-list">
        {shown.length === 0 && <div className="empty-dashed" style={{ marginTop: 0 }}>No templates in this category yet.</div>}
        {shown.map((t) => (
          <div key={t.id} className={`template-row tier-${t.required_tier}`}>
            <div className="template-thumb"><i /><div><i /><i style={{ width: '80%' }} /><i style={{ width: '55%' }} /></div></div>
            <div>
              <div className="row gap-8">
                <span className={`tier-badge ${t.required_tier}`}>{t.required_tier}</span>
                <span className="trend-genre">{contentTypeLabel(t.category)}</span>
              </div>
              <div className="card-title mt-6">{t.name}</div>
              <p className="row-sub mt-4">{t.description}</p>
              {t.unlocked ? (
                <button className="btn btn-sm btn-primary mt-10" onClick={() => onPick(t)}>
                  {selectedId === t.id ? 'Selected' : 'Use template'}
                </button>
              ) : (
                <button className="btn btn-sm mt-10" style={{ background: 'var(--ink)', color: '#fff' }} onClick={() => navigate('/settings/pricing')}>
                  Unlock
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Dialog>
  );
}

export default function Create() {
  const navigate = useNavigate();
  const toast = useToast();
  const { state } = useLocation();
  const { user } = useAuth();
  const isFree = user?.plan_tier === 'FREE';

  const [form, setForm] = useState({
    topic: state?.topic || '',
    audience: AUDIENCES[0],
    content_type: 'Carousel',
    language: 'English',
    tone: TONES[0],
    template_id: null,
  });
  const [templates, setTemplates] = useState([]);
  const [usage, setUsage] = useState(null);
  const [images, setImages] = useState([]);
  const [overlay, setOverlay] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    templatesApi.list().then(setTemplates).catch(() => {});
    plansApi.usage().then(setUsage).catch(() => {});
    settingsApi.get()
      .then((s) => setForm((f) => ({
        ...f,
        content_type: CONTENT_TYPES.some((t) => t.value === s.default_content_type) ? s.default_content_type : f.content_type,
        tone: TONES.includes(s.default_tone) ? s.default_tone : f.tone,
      })))
      .catch(() => {});
  }, []);

  // Revoke preview URLs only when leaving the page; the list is still shown until then.
  const imagesRef = useRef(images);
  imagesRef.current = images;
  useEffect(() => () => imagesRef.current.forEach((img) => URL.revokeObjectURL(img.url)), []);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const template = templates.find((t) => t.id === form.template_id);
  const creditsMaxed = usage && usage.credits_used >= usage.credits_limit;

  const pickType = (value) =>
    setForm((f) => ({ ...f, content_type: value, template_id: template?.category === value ? f.template_id : null }));

  const pickLanguage = (value) => {
    if (isFree && value !== 'English') setOverlay({ upsell: 'Multilingual output' });
    else set('language', value);
  };

  const addImages = (e) => {
    const files = Array.from(e.target.files || []);
    setImages((list) => [
      ...list,
      ...files.map((file) => ({ name: file.name, size: formatSize(file.size), url: URL.createObjectURL(file) })),
    ]);
    e.target.value = '';
  };

  const removeImage = (img) => {
    URL.revokeObjectURL(img.url);
    setImages((list) => list.filter((i) => i !== img));
  };

  const generate = async (e) => {
    e.preventDefault();
    if (!form.topic.trim()) {
      toast.error('Add a topic to generate ideas.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const topic = form.topic.trim();
      const project = await projectsApi.create({ ...form, topic, name: topic, weekly_plan_day_id: state?.dayId ?? null });
      toast('Draft created. Review the strategy to generate assets.');
      navigate(`/projects/${project.id}`);
    } catch (err) {
      // 403 = language or template above the doctor's plan.
      if (err?.response?.status === 403) setOverlay({ upsell: template?.name || 'Multilingual output', detail: errorMessage(err) });
      else setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Layout kicker="AI ideation" title="Create content">
      <form className="card form" onSubmit={generate}>
        <div>
          <label className="label" htmlFor="topic">Topic</label>
          <input
            id="topic"
            className="input"
            value={form.topic}
            onChange={(e) => set('topic', e.target.value)}
            placeholder="e.g. Blood pressure basics"
          />
        </div>

        <div>
          <label className="label" htmlFor="audience">Audience</label>
          <select id="audience" className="select" value={form.audience} onChange={(e) => set('audience', e.target.value)}>
            {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>

        <div>
          <span className="label label-chips">Content type</span>
          <div className="row gap-8 wrap">
            {CONTENT_TYPES.map((t) => (
              <button
                type="button"
                key={t.value}
                className={`chip ${form.content_type === t.value ? 'on' : ''}`}
                onClick={() => pickType(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="label label-chips">Language</span>
          <div className="row gap-8 wrap">
            {LANGUAGES.map((l) => (
              <button
                type="button"
                key={l.value}
                className={`chip ${form.language === l.value ? 'on' : ''}`}
                onClick={() => pickLanguage(l.value)}
              >
                {l.label}
              </button>
            ))}
          </div>
          <p className="note">
            {isFree ? 'Free plan is English only. Pro adds Hindi and Marathi.' : 'Hindi and Marathi are included in your plan.'}
          </p>
        </div>

        <div>
          <label className="label" htmlFor="tone">Tone</label>
          <select id="tone" className="select" value={form.tone} onChange={(e) => set('tone', e.target.value)}>
            {TONES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>

        <div>
          <span className="label">Reference images <span className="opt">· optional</span></span>
          <label className="upload">
            <ImageIcon />
            <div>
              <div className="upload-title">{images.length ? 'Add another reference image' : 'Add reference images'}</div>
              <div className="upload-sub">Scans, charts or clinic photos to guide the visuals</div>
            </div>
            <input type="file" accept="image/*" multiple hidden onChange={addImages} />
          </label>
          {images.length > 0 && (
            <div className="attached">
              {images.map((img) => (
                <div key={img.url} className="attached-row">
                  <img src={img.url} alt="" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="attached-name">{img.name}</div>
                    <div className="attached-size">{img.size}</div>
                  </div>
                  <button type="button" className="attached-remove" aria-label={`Remove ${img.name}`} onClick={() => removeImage(img)}>
                    <CloseIcon width={15} height={15} strokeWidth={2} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button type="button" className="picker-row" onClick={() => setOverlay('templates')}>
          <span>{template ? `Template · ${template.name}` : 'Choose a template (optional)'}</span>
          <ChevronRightIcon width={18} height={18} strokeWidth={2} />
        </button>

        {error && <div className="banner banner-error">{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy || creditsMaxed}>
          {busy ? 'Generating…' : 'Generate ideas'}
        </button>
        {creditsMaxed && (
          <div className="banner banner-error row gap-10">
            <span className="grow">You have reached your monthly limit.</span>
            <button type="button" className="btn btn-xs btn-primary" onClick={() => navigate('/settings/pricing')}>Upgrade plan</button>
          </div>
        )}
      </form>

      {busy && (
        <div className="card center" style={{ padding: 22 }}>
          <div className="spinner" />
          <div className="upload-title">Drafting ideas for {form.topic.trim() || 'your topic'}…</div>
          <p className="fine mt-4">This can take a few seconds.</p>
        </div>
      )}

      {overlay?.upsell && (
        <UpsellDialog name={overlay.upsell} detail={overlay.detail} tier="PRO" onClose={() => setOverlay(null)} />
      )}
      {overlay === 'templates' && (
        <TemplatesDialog
          templates={templates}
          contentType={form.content_type}
          selectedId={form.template_id}
          onClose={() => setOverlay(null)}
          onPick={(t) => {
            setForm((f) => ({ ...f, template_id: t.id, content_type: t.category }));
            setOverlay(null);
            toast(`Template “${t.name}” selected.`);
          }}
        />
      )}
    </Layout>
  );
}
