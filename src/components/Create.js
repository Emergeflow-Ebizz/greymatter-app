import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Layout from './Layout';
import Dialog from './Dialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { plansApi, projectsApi, settingsApi, templatesApi } from '../api';
import { errorMessage } from '../api/client';
import {
  AUDIENCES, CONTENT_TYPES, LANGUAGES, TONES, VIDEO_SECONDS, contentTypeLabel, contentTypesLabel, contentTypesOutput,
  durationLabel, makesVideoScript,
} from '../lib/format';
import Loader from './Loader';
import { ChevronRightIcon, CloseIcon, ImageIcon } from './Icons';
import { TemplateStrip } from './templates/TemplateGallery';

const formatSize = (bytes) =>
  bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// Same limits the API enforces on POST /projects/{id}/reference-images, checked up front
// so a bad file is caught before a draft is created.
const REFERENCE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_REFERENCE_IMAGE_BYTES = 3.75 * 1024 * 1024;
const MAX_REFERENCE_IMAGES = 5;
const MAX_IDEA_DETAILS = 1000; // the API's MAX_IDEA_DETAILS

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

// Refine: the doctor says more about the picked idea; only that idea is rewritten, following
// it along with the choices on the form. The other ideas stay as they are.
function RefineDialog({ idea, initial, onSubmit, onClose }) {
  const [text, setText] = useState(initial);
  const ready = text.trim().length > 0;
  return (
    <Dialog onClose={onClose} label="Refine this idea">
      <form onSubmit={(e) => { e.preventDefault(); if (ready) onSubmit(text.trim()); }}>
        <span className="kicker kicker-brand">Refine</span>
        <h3 className="dialog-title mt-4">Describe your idea in more detail</h3>
        <p className="body mt-8">Refining <b>{idea.title}</b>. Say who it's for, the angle you have in mind, or a point it must make. Only this idea changes; your other ideas, topic and choices stay as they are.</p>
        <textarea className="textarea mt-12" style={{ height: 130 }} autoFocus aria-label="Describe your idea"
          maxLength={MAX_IDEA_DETAILS} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="e.g. For newly diagnosed patients who stop their tablets once the reading looks normal" />
        <p className="note" style={{ textAlign: 'right' }}>{text.length} / {MAX_IDEA_DETAILS}</p>
        <button type="submit" className="btn btn-primary btn-block btn-md mt-8" disabled={!ready}>Refine this idea</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={onClose}>Cancel</button>
      </form>
    </Dialog>
  );
}

function IdeaList({ ideas, picked, onPick, refined = {} }) {
  return (
    <div className="idea-list" role="radiogroup" aria-label="Ideas">
      {ideas.map((idea, i) => (
        <button key={`${idea.title}-${i}`} type="button" role="radio" aria-checked={picked === i}
          className={`idea-card ${picked === i ? 'on' : ''}`} onClick={() => onPick(i)}>
          <span className="idea-num">{i + 1}</span>
          <span className="idea-text">
            <span className="idea-title">{idea.title}</span>
            <span className="idea-hook">“{idea.hook}”</span>
            <span className="idea-plan">{idea.plan}</span>
            {refined[i] && <span className="idea-refined">Refined with: “{refined[i]}”</span>}
          </span>
        </button>
      ))}
    </div>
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
        {CONTENT_TYPES.map((t) => t.value).map((c) => (
          <button key={c} className={`chip chip-sm ${filter === c ? 'on' : ''}`} onClick={() => setFilter(c)}>
            {c === 'All' ? 'All' : contentTypeLabel(c)}
          </button>
        ))}
      </div>
      <div className="dialog-list">
        {shown.length === 0 && <div className="empty-dashed" style={{ marginTop: 0 }}>No templates in this category yet.</div>}
        {shown.map((t) => (
          <div key={t.id} className={`template-row tier-${t.required_tier} ${t.layout ? 'designed' : ''}`}>
            {/* A designed template shows its own four slides, with sample content. */}
            {t.layout
              ? <div className="template-preview" aria-hidden="true"><TemplateStrip layout={t.layout} /></div>
              : <div className="template-thumb"><i /><div><i /><i style={{ width: '80%' }} /><i style={{ width: '55%' }} /></div></div>}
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
    // One or several; 'All' alone means everything.
    content_types: ['Carousel'],
    language: 'English',
    tone: TONES[0],
    template_id: null,
    // How long the video script runs; sent only when a video script is being made.
    video_seconds: VIDEO_SECONDS.default,
  });
  const [templates, setTemplates] = useState([]);
  const [usage, setUsage] = useState(null);
  const [images, setImages] = useState([]);
  const [overlay, setOverlay] = useState(null);
  // false, or what's running: 'ideas' | 'refine' | 'accept'.
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The ideas step: five ideas for the form's choices; one is accepted to create the project.
  const [ideas, setIdeas] = useState(null);
  const [picked, setPicked] = useState(0);
  // What each refined idea was refined with, by its place in the list.
  const [refined, setRefined] = useState({});

  useEffect(() => {
    templatesApi.list().then(setTemplates).catch(() => {});
    plansApi.usage().then(setUsage).catch(() => {});
    settingsApi.get()
      .then((s) => setForm((f) => ({
        ...f,
        content_types: CONTENT_TYPES.some((t) => t.value === s.default_content_type) ? [s.default_content_type] : f.content_types,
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

  // A template designs the carousel, so it also stays with "All" (which includes one).
  // A template designs one kind of content: it stays while that kind (or "All") is chosen.
  const templateFits = (category, types) => types.includes(category) || (types.includes('All') && category === 'Carousel');
  // Several types can be picked; "All" is everything on its own, so it replaces the others.
  const toggleType = (types, value) => {
    if (value === 'All') return types.includes('All') ? [] : ['All'];
    const rest = types.filter((t) => t !== 'All');
    return rest.includes(value) ? rest.filter((t) => t !== value) : [...rest, value];
  };
  const pickType = (value) => setForm((f) => {
    const types = toggleType(f.content_types, value);
    return { ...f, content_types: types, template_id: template && templateFits(template.category, types) ? f.template_id : null };
  });

  const pickLanguage = (value) => {
    if (isFree && value !== 'English') setOverlay({ upsell: 'Multilingual output' });
    else set('language', value);
  };

  const addImages = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const problems = [];
    const accepted = files.filter((file) => {
      if (!REFERENCE_IMAGE_TYPES.includes(file.type)) problems.push(`${file.name} is not a PNG, JPEG or WEBP image`);
      else if (file.size > MAX_REFERENCE_IMAGE_BYTES) problems.push(`${file.name} is larger than 3.75 MB`);
      else return true;
      return false;
    });
    const room = MAX_REFERENCE_IMAGES - images.length;
    if (accepted.length > room) problems.push(`Only ${MAX_REFERENCE_IMAGES} reference images can be added`);
    const added = accepted.slice(0, Math.max(0, room));
    if (problems.length) toast.error(`${problems.join('. ')}.`);
    if (!added.length) return;
    setImages((list) => [
      ...list,
      ...added.map((file) => ({ file, name: file.name, size: formatSize(file.size), url: URL.createObjectURL(file) })),
    ]);
  };

  // Uploads one at a time, in the order shown, and keeps going past a failure so one bad
  // file doesn't cost the rest. Returns the failures as "<name>: <reason>".
  const uploadImages = async (projectId) => {
    const failures = [];
    for (const img of images) {
      try {
        await projectsApi.uploadReferenceImage(projectId, img.file);
      } catch (err) {
        failures.push(`${img.name}: ${errorMessage(err)}`);
      }
    }
    return failures;
  };

  const removeImage = (img) => {
    URL.revokeObjectURL(img.url);
    setImages((list) => list.filter((i) => i !== img));
  };

  const choices = () => ({
    ...form, topic: form.topic.trim(), weekly_plan_day_id: state?.dayId ?? null,
    video_seconds: makesVideoScript(form.content_types) ? form.video_seconds : null,
  });
  const failed = (err) => {
    // 403 = language or template above the doctor's plan.
    if (err?.response?.status === 403) setOverlay({ upsell: template?.name || 'Multilingual output', detail: errorMessage(err) });
    else setError(errorMessage(err));
  };

  // "Generate ideas": five ideas for the choices.
  const fetchIdeas = async () => {
    setBusy('ideas');
    setError('');
    try {
      const { ideas: next } = await projectsApi.ideas({ ...choices(), details: '', previous: [] });
      setIdeas(next);
      setPicked(0);
      setRefined({});
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  const generate = (e) => {
    e.preventDefault();
    if (!form.topic.trim()) {
      toast.error('Add a topic to generate ideas.');
      return;
    }
    if (!form.content_types.length) {
      toast.error('Choose at least one type of content.');
      return;
    }
    fetchIdeas();
  };

  // Refine: only the picked idea is rewritten; the others keep their place and words.
  const refine = async (text) => {
    const index = picked;
    setOverlay(null);
    setBusy('refine');
    setError('');
    try {
      const { idea } = await projectsApi.refineIdea({ ...choices(), idea: ideas[index], details: text });
      setIdeas((list) => list.map((old, i) => (i === index ? idea : old)));
      setRefined((notes) => ({ ...notes, [index]: text }));
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  const accept = async () => {
    const idea = ideas[picked];
    setBusy('accept');
    setError('');
    try {
      const { topic, ...rest } = choices();
      const project = await projectsApi.create({ ...rest, topic, name: topic, idea });
      // The draft exists now, so an upload failure must not look like the whole thing
      // failed - say which images didn't make it and still open the draft.
      const failures = await uploadImages(project.id);
      if (failures.length) {
        toast.error(
          `Draft created, but ${failures.length} of ${images.length} reference image${images.length === 1 ? '' : 's'} `
            + `failed to upload (${failures.join('; ')}). Assets will be generated without ${failures.length === 1 ? 'it' : 'them'}.`
        );
      } else {
        toast(images.length
          ? `Idea accepted with ${images.length} reference image${images.length === 1 ? '' : 's'}. Approve the strategy to generate assets.`
          : 'Idea accepted. Approve the strategy to generate assets.');
      }
      navigate(`/projects/${project.id}`);
    } catch (err) {
      failed(err);
      setBusy(false);
    }
  };

  return (
    <Layout kicker="AI ideation" title="Create content">
      {ideas ? (
        <section className="card">
          <div className="card-head">
            <div>
              <span className="kicker kicker-brand">Ideas</span>
              <h2 className="card-title mt-4">Pick the idea to build on</h2>
            </div>
            <button type="button" className="btn btn-xs btn-ghost" disabled={Boolean(busy)} onClick={() => setIdeas(null)}>Change choices</button>
          </div>
          <p className="fine mt-6">
            {form.topic.trim()} · {contentTypesLabel(form.content_types)}
            {makesVideoScript(form.content_types) ? ` (${durationLabel(form.video_seconds)} video)` : ''} · {form.language} · {form.audience} · {form.tone}
          </p>
          <IdeaList ideas={ideas} picked={picked} onPick={setPicked} refined={refined} />
          {error && <div className="banner banner-error mt-12">{error}</div>}
          <div className="idea-actions">
            <button type="button" className="btn btn-secondary btn-lg" disabled={Boolean(busy)} onClick={() => setOverlay('refine')}>Refine</button>
            <button type="button" className="btn btn-primary btn-lg" disabled={Boolean(busy) || !ideas[picked]} onClick={accept}>Accept idea</button>
          </div>
        </section>
      ) : (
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
                className={`chip ${form.content_types.includes(t.value) ? 'on' : ''}`}
                aria-pressed={form.content_types.includes(t.value)}
                onClick={() => pickType(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="note">{contentTypesOutput(form.content_types)} Pick as many types as you like, or All.</p>
        </div>

        {makesVideoScript(form.content_types) && (
          <div>
            <div className="duration-head">
              <label className="label" htmlFor="video-seconds">Video length</label>
              <span className="duration-value">{durationLabel(form.video_seconds)}</span>
            </div>
            <input
              id="video-seconds"
              type="range"
              className="duration-range"
              min={VIDEO_SECONDS.min}
              max={VIDEO_SECONDS.max}
              step={VIDEO_SECONDS.step}
              value={form.video_seconds}
              onChange={(e) => set('video_seconds', Number(e.target.value))}
              aria-valuetext={durationLabel(form.video_seconds)}
              style={{ '--fill': `${((form.video_seconds - VIDEO_SECONDS.min) / (VIDEO_SECONDS.max - VIDEO_SECONDS.min)) * 100}%` }}
            />
            <div className="duration-scale" aria-hidden="true">
              <span>{durationLabel(VIDEO_SECONDS.min)}</span>
              <span>{durationLabel(VIDEO_SECONDS.max)}</span>
            </div>
            <p className="note">The video script is written to run this long when spoken at a calm pace.</p>
          </div>
        )}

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
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={Boolean(busy) || creditsMaxed}>
          {busy ? 'Generating…' : 'Generate ideas'}
        </button>
        {creditsMaxed && (
          <div className="banner banner-error row gap-10">
            <span className="grow">You have reached your monthly limit.</span>
            <button type="button" className="btn btn-xs btn-primary" onClick={() => navigate('/settings/pricing')}>Upgrade plan</button>
          </div>
        )}
      </form>
      )}

      {busy && (
        <Loader overlay {...{
          ideas: { label: `Drafting ideas for ${form.topic.trim() || 'your topic'}…`, sub: 'Five different angles to choose from. This can take a few seconds.' },
          refine: { label: 'Refining this idea…', sub: 'Only the idea you picked changes, following your description.' },
          accept: { label: 'Setting up your project…', sub: 'Saving the idea as your content strategy.' },
        }[busy]} />
      )}
      {overlay === 'refine' && ideas?.[picked] && (
        <RefineDialog idea={ideas[picked]} initial={refined[picked] || ''} onSubmit={refine} onClose={() => setOverlay(null)} />
      )}

      {overlay?.upsell && (
        <UpsellDialog name={overlay.upsell} detail={overlay.detail} tier="PRO" onClose={() => setOverlay(null)} />
      )}
      {overlay === 'templates' && (
        <TemplatesDialog
          templates={templates}
          contentType={form.content_types.includes('All') || form.content_types.includes('Carousel') ? 'Carousel' : form.content_types[0] || 'All'}
          selectedId={form.template_id}
          onClose={() => setOverlay(null)}
          onPick={(t) => {
            setForm((f) => ({ ...f, template_id: t.id, content_types: templateFits(t.category, f.content_types) ? f.content_types : [...f.content_types.filter((x) => x !== 'All'), t.category] }));
            setOverlay(null);
            toast(t.layout
              ? `Template “${t.name}” selected. The carousel will be made in its design.`
              : `Template “${t.name}” selected.`);
          }}
        />
      )}
    </Layout>
  );
}
