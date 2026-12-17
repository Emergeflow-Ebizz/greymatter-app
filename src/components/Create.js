import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Layout from './Layout';
import Dialog from './Dialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { plansApi, projectsApi, settingsApi, studioApi, templatesApi } from '../api';
import { errorMessage } from '../api/client';
import {
  AUDIENCES, CAROUSEL_SLIDES, LANGUAGES, OFFERED_CONTENT_TYPES, TONES, VIDEO_SECONDS, contentTypesLabel, contentTypesOutput,
  durationLabel, makesCarousel, makesVideoScript,
} from '../lib/format';
import Loader from './Loader';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, ImageIcon } from './Icons';
import { TemplateStrip } from './templates/TemplateGallery';
import { TEMPLATES } from '../lib/carouselTemplates';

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

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const SWIPE_DISTANCE = 70; // px a drag must travel to count as a swipe

// How many ideas the deck holds. They are written one at a time: the first on "Generate
// ideas", each next one only when the doctor moves past the last one written.
const IDEA_TOTAL = 5;

// What the loader says while an idea is written, a line at a time.
const IDEA_STEPS = [
  'Reading your topic and choices',
  'Looking for a fresh angle',
  'Writing a hook patients stop for',
  'Shaping the plan',
];
const IDEA_STEPS_NEXT = ['Setting aside the angles you’ve seen', ...IDEA_STEPS.slice(1)];

// The front card while an idea is being written: a glowing spark, the idea's number, a
// status line that moves on every couple of seconds, and the card's shape filling in.
function IdeaLoader({ number, total }) {
  const steps = number > 1 ? IDEA_STEPS_NEXT : IDEA_STEPS;
  const [at, setAt] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setAt((i) => Math.min(i + 1, steps.length - 1)), 1800);
    return () => clearInterval(timer);
  }, [steps.length]);
  return (
    <div className="idea-card on idea-top idea-loading" role="status" aria-label={`Writing idea ${number} of ${total}`}>
      <span className="idea-spark" aria-hidden="true">
        <span className="idea-spark-ring" />
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
          <path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" />
          <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" opacity=".75" />
        </svg>
      </span>
      <span className="idea-text grow">
        <span className="idea-loading-kicker">Idea {number} of {total}</span>
        <span key={at} className="idea-loading-step">{steps[at]}…</span>
        <span className="idea-skeleton" style={{ width: '62%' }} />
        <span className="idea-skeleton" style={{ width: '88%' }} />
        <span className="idea-skeleton" style={{ width: '74%' }} />
        <span className="idea-loading-bar"><span /></span>
      </span>
    </div>
  );
}

// The ideas as a stacked deck: the pick in front, in full, and the next ones (up to three)
// stacked behind it, their top edges peeking out above, each a little narrower. Swiping the
// front card (left: next, right: previous) sends it off and brings the next one up; a tap on
// a card behind brings that idea to the front; the dots, arrows and arrow keys work too.
// Going past the last idea written asks for the next one (`onMore`) until there are five;
// after that the deck goes round the ends.
function IdeaStack({ ideas, picked, onPick, onMore, loading = false, total = IDEA_TOTAL, refined = {} }) {
  const count = ideas.length;
  const idea = loading ? null : ideas[picked];
  const behind = Math.min(3, total - 1);
  const [drag, setDrag] = useState(null); // {x0, dx} while the front card is held
  const [leaving, setLeaving] = useState(null); // 'left' | 'right' while it flies off

  const go = (i) => onPick(((i % count) + count) % count);
  const step = (dir) => {
    if (loading || !count) return;
    if (dir > 0 && picked === count - 1 && count < total) onMore();
    else go(picked + dir);
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  };

  const onPointerDown = (e) => {
    if (loading || !count || leaving || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ x0: e.clientX, dx: 0 });
  };
  const onPointerMove = (e) => { if (drag) setDrag({ ...drag, dx: e.clientX - drag.x0 }); };
  const onPointerUp = () => {
    if (!drag) return;
    const { dx } = drag;
    setDrag(null);
    if (Math.abs(dx) < SWIPE_DISTANCE) return; // springs back
    if (reducedMotion()) step(dx < 0 ? 1 : -1);
    else setLeaving(dx < 0 ? 'left' : 'right');
  };
  const onAnimationEnd = (e) => {
    if (!leaving || e.target !== e.currentTarget) return;
    const dir = leaving === 'left' ? 1 : -1;
    setLeaving(null);
    step(dir);
  };

  const layers = Array.from({ length: behind }, (_, j) => behind - j); // farthest first
  // A card behind: an idea already written comes to the front; past the last one, the next
  // idea is written (until there are five, then the deck goes round).
  const pickBehind = (k) => {
    if (loading || !count) return;
    const i = picked + k;
    if (i < count) onPick(i);
    else if (count < total) onMore();
    else onPick(i % count);
  };

  return (
    <div className="idea-deck" role="region" aria-roledescription="carousel" aria-label="Ideas" tabIndex={0}
      onKeyDown={onKeyDown} style={{ '--behind': behind }}>
      <div className="idea-stack">
        {layers.map((k) => {
          const i = picked + k;
          const known = count ? ideas[i < count || count < total ? i : i % count] : null;
          return (
            // A mouse and touch shortcut; the dots below are the accessible way to the same idea.
            <div key={`layer-${k}`} className={`idea-layer ${known ? '' : 'idea-layer-new'}`} aria-hidden="true"
              title={known?.title || 'Next idea'} style={{ '--k': k }} onClick={() => pickBehind(k)} />
          );
        })}
        {loading ? <IdeaLoader number={count + 1} total={total} /> : (
        <div
          key={picked}
          className={`idea-card on idea-top ${drag ? 'dragging' : ''} ${leaving ? `leaving-${leaving}` : ''}`}
          style={drag ? { transform: `translateX(${drag.dx}px) rotate(${drag.dx / 28}deg)` } : undefined}
          role="group"
          aria-roledescription="slide"
          aria-label={`Idea ${picked + 1} of ${total}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => setDrag(null)}
          onAnimationEnd={onAnimationEnd}
        >
          <span className="idea-num">{picked + 1}</span>
          <span className="idea-text">
            <span className="idea-title">{idea.title}</span>
            <span className="idea-hook">“{idea.hook}”</span>
            <span className="idea-plan">{idea.plan}</span>
            {refined[picked] && <span className="idea-refined">Refined with: “{refined[picked]}”</span>}
          </span>
        </div>
        )}
      </div>
      <div className="idea-pager">
        <button type="button" className="idea-arrow" aria-label="Previous idea" disabled={loading || count < 2} onClick={() => step(-1)}>
          <ChevronLeftIcon width={16} height={16} strokeWidth={2.2} />
        </button>
        <div className="idea-dots">
          {Array.from({ length: total }, (_, i) => {
            const item = ideas[i];
            if (item) {
              return (
                <button key={i} type="button" className={`idea-dot ${!loading && i === picked ? 'on' : ''}`}
                  aria-label={`Idea ${i + 1}: ${item.title}`} aria-current={!loading && i === picked ? 'true' : undefined}
                  disabled={loading} onClick={() => onPick(i)} />
              );
            }
            const writing = loading && i === count;
            // The next idea's dot writes it; the ones after it wait their turn.
            return (
              <button key={i} type="button" className={`idea-dot idea-dot-new ${writing ? 'writing' : ''}`}
                aria-label={writing ? `Writing idea ${i + 1}` : `Write idea ${i + 1}`}
                disabled={loading || i !== count} onClick={onMore} />
            );
          })}
        </div>
        <button type="button" className="idea-arrow" aria-label="Next idea"
          disabled={loading || !count} onClick={() => step(1)}>
          <ChevronRightIcon width={16} height={16} strokeWidth={2.2} />
        </button>
        <span className="sr-only" aria-live="polite">
          {loading ? `Writing idea ${count + 1} of ${total}` : `Idea ${picked + 1} of ${total}`}
        </span>
      </div>
    </div>
  );
}

// A template whose design the admin uploaded (a PDF or image): its pages go behind the slides.
const hasUploadedDesign = (t) => !t?.layout && Array.isArray(t?.design_pages) && t.design_pages.length > 0;

// Templates design carousels, so the library lists only the carousel ones.
function TemplatesDialog({ templates, selectedId, onPick, onClose }) {
  const navigate = useNavigate();
  const shown = templates.filter((t) => t.category === 'Carousel');

  return (
    <Dialog onClose={onClose} wide label="Templates">
      <div className="card-head">
        <div>
          <span className="kicker kicker-brand">Library</span>
          <h3 className="dialog-title mt-4">Carousel templates</h3>
        </div>
        <button className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close"><CloseIcon width={15} height={15} /></button>
      </div>
      <div className="dialog-list" style={{ marginTop: 14 }}>
        {shown.length === 0 && <div className="empty-dashed" style={{ marginTop: 0 }}>No carousel templates yet.</div>}
        {shown.map((t) => (
          <div key={t.id} className={`template-row tier-${t.required_tier} ${t.layout || hasUploadedDesign(t) ? 'designed' : ''}`}>
            {/* A designed template shows its own slides, with sample content; an uploaded
                design shows its pages (page 1 is the cover). */}
            {t.layout
              ? <div className="template-preview" aria-hidden="true"><TemplateStrip layout={t.layout} /></div>
              : hasUploadedDesign(t)
                ? (
                  <div className="template-preview design-pages" aria-hidden="true">
                    {t.design_pages.map((url) => <img key={url} src={url} alt="" loading="lazy" />)}
                  </div>
                )
                : <div className="template-thumb"><i /><div><i /><i style={{ width: '80%' }} /><i style={{ width: '55%' }} /></div></div>}
            <div>
              <div className="row gap-8">
                <span className={`tier-badge ${t.required_tier}`}>{t.required_tier}</span>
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
  const location = useLocation();
  const { state } = location;
  const { user } = useAuth();
  // During the beta every feature is open, with no limits.
  const isFree = !user?.beta && user?.plan_tier === 'FREE';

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
    // How many slides the carousel has (the closing contact slide isn't counted).
    slide_count: CAROUSEL_SLIDES.default,
  });
  const [templates, setTemplates] = useState([]);
  const [usage, setUsage] = useState(null);
  const [images, setImages] = useState([]);
  const [overlay, setOverlay] = useState(null);
  // false, or what's running: 'ideas' | 'refine' | 'accept' | 'generate' | 'studio'.
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The ideas step: up to five ideas for the form's choices, written one at a time; the one on
  // top is picked to create the project. `starting` while the first one is being written.
  const [ideas, setIdeas] = useState(null);
  const [starting, setStarting] = useState(false);
  const [picked, setPicked] = useState(0);
  // What each refined idea was refined with, by its place in the list.
  const [refined, setRefined] = useState({});
  // The weekly-plan day the topic came from, if any (kept in the saved draft too).
  const [dayId, setDayId] = useState(state?.dayId ?? null);

  // The page is saved as a Draft project as the doctor goes (once there is a topic), so it
  // can be reopened from Projects where they left it: /create?draft=<id>.
  const openedDraft = useRef(Number(new URLSearchParams(location.search).get('draft')) || null).current;
  const [restoring, setRestoring] = useState(Boolean(openedDraft));
  const draftId = useRef(openedDraft);
  const draftMade = useRef(false); // the project was made from it: stop saving
  const saving = useRef(Promise.resolve());
  const latest = useRef(null);
  latest.current = { form, ideas, picked, refined, dayId, location };

  useEffect(() => {
    templatesApi.list().then(setTemplates).catch(() => {});
    plansApi.usage().then(setUsage).catch(() => {});
    if (openedDraft) return; // a reopened draft keeps its own choices
    settingsApi.get()
      .then((s) => setForm((f) => ({
        ...f,
        content_types: s.default_content_type !== 'All' && OFFERED_CONTENT_TYPES.some((t) => t.value === s.default_content_type) ? [s.default_content_type] : f.content_types,
        tone: TONES.includes(s.default_tone) ? s.default_tone : f.tone,
        // The language picked last time (saved when ideas are made).
        language: LANGUAGES.some((l) => l.value === s.default_language) ? s.default_language : f.language,
      })))
      .catch(() => {});
  }, [openedDraft]);

  // Reopening a draft: its choices, and its ideas when it was left on the ideas step.
  useEffect(() => {
    if (!openedDraft) return;
    projectsApi.get(openedDraft)
      .then((p) => {
        const saved = p.draft_state;
        if (!saved) {
          navigate(`/projects/${p.id}`, { replace: true }); // made since: open the project
          return;
        }
        setForm((f) => ({ ...f, ...saved.form }));
        setDayId(saved.day_id ?? null);
        if (saved.step === 'ideas' && saved.ideas?.length) {
          setIdeas(saved.ideas);
          setPicked(Math.min(saved.picked || 0, saved.ideas.length - 1));
          setRefined(saved.refined || {});
          navigate(`/create?draft=${p.id}`, { state: { ideasStep: true } });
        }
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setRestoring(false));
  }, [openedDraft, navigate]);

  // Saves the page as it is now, one save at a time; never gets in the doctor's way.
  const saveDraft = () => {
    saving.current = saving.current.then(async () => {
      const { form: f, ideas: shown, picked: index, refined: notes, dayId: day, location: here } = latest.current;
      if (draftMade.current || !f.topic.trim()) return;
      const state = { form: f, day_id: day, ...(shown ? { ideas: shown, picked: index, refined: notes } : {}) };
      try {
        const saved = await projectsApi.saveDraft(draftId.current, {
          step: shown ? 'ideas' : 'details', topic: f.topic, content_types: f.content_types, language: f.language,
          audience: f.audience, tone: f.tone, state,
        });
        if (!draftId.current) {
          draftId.current = saved.id;
          // The address now opens this draft, so a refresh comes back to it.
          navigate(`${here.pathname}?draft=${saved.id}`, { replace: true, state: here.state });
        }
      } catch {
        // Saving is a convenience: the doctor carries on either way.
      }
    });
    return saving.current;
  };
  const saveDraftRef = useRef(saveDraft);
  saveDraftRef.current = saveDraft;
  useEffect(() => {
    if (restoring || !form.topic.trim()) return undefined;
    const timer = setTimeout(() => saveDraftRef.current(), 800);
    return () => clearTimeout(timer);
  }, [form, ideas, picked, refined, restoring]);

  // The ideas step is its own history entry (state.ideasStep), so Back - the browser's or the
  // page's - returns to the choices with the form as it was, instead of leaving Create.
  useEffect(() => {
    if (!state?.ideasStep) setIdeas(null);
  }, [state]);
  const showIdeas = (next) => {
    setIdeas(next);
    navigate(location.pathname + location.search, { state: { ...state, ideasStep: true }, replace: Boolean(state?.ideasStep) });
  };
  const leaveIdeas = () => (state?.ideasStep ? navigate(-1) : setIdeas(null));
  const back = () => {
    if (ideas) leaveIdeas();
    else if (location.key !== 'default') navigate(-1);
    else navigate('/home');
  };

  // Revoke preview URLs only when leaving the page; the list is still shown until then.
  const imagesRef = useRef(images);
  imagesRef.current = images;
  useEffect(() => () => imagesRef.current.forEach((img) => URL.revokeObjectURL(img.url)), []);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const template = templates.find((t) => t.id === form.template_id);
  // How many slide designs the chosen template has (0 = no designed template).
  const templateDesigns = template?.layout ? TEMPLATES[template.layout]?.sample.length || 0 : 0;
  const creditsMaxed = usage && !usage.beta && usage.credits_used >= usage.credits_limit;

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
    ...form, topic: form.topic.trim(), weekly_plan_day_id: dayId,
    video_seconds: makesVideoScript(form.content_types) ? form.video_seconds : null,
    // A designed template is laid out over the chosen count too (its middle designs repeat).
    slide_count: makesCarousel(form.content_types) ? form.slide_count : null,
  });
  const failed = (err) => {
    // 403 = language or template above the doctor's plan.
    if (err?.response?.status === 403) setOverlay({ upsell: template?.name || 'Multilingual output', detail: errorMessage(err) });
    else setError(errorMessage(err));
  };

  // "Generate ideas": the first idea for the choices. The deck shows at once, with the loader
  // on top, so the doctor watches it being written instead of waiting on the form.
  const fetchIdeas = async () => {
    setBusy('ideas');
    setStarting(true);
    setError('');
    try {
      const { ideas: next } = await projectsApi.ideas({ ...choices(), details: '', previous: [], count: 1 });
      showIdeas(next.slice(0, 1));
      setPicked(0);
      setRefined({});
    } catch (err) {
      failed(err);
    } finally {
      setStarting(false);
      setBusy(false);
    }
  };

  // The next idea, only when the doctor moves past the last one. One small request: the
  // choices and the titles already shown (so it takes another angle), never the full ideas.
  const fetchNextIdea = async () => {
    if (busy || !ideas || ideas.length >= IDEA_TOTAL) return;
    const shown = ideas;
    setBusy('next');
    setError('');
    try {
      const { ideas: next } = await projectsApi.ideas({
        ...choices(), details: '', previous: shown.map((i) => i.title), count: 1,
      });
      if (!next?.length) throw new Error('No idea came back. Please try again.');
      setIdeas([...shown, next[0]]);
      setPicked(shown.length);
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

  // "Select idea & generate content": the project is created from the idea on top, its
  // reference images uploaded, and its content generated, in one go. A carousel then opens
  // in the Content Studio (where this session may use it), anything else on its project page.
  const accept = async () => {
    const idea = ideas[picked];
    setBusy('accept');
    setError('');
    let project;
    try {
      await saveDraft(); // so the saved draft becomes this project
      const { topic, ...rest } = choices();
      project = await projectsApi.create({ ...rest, topic, name: topic, idea, draft_id: draftId.current });
      draftMade.current = true;
    } catch (err) {
      failed(err);
      setBusy(false);
      return;
    }
    // The draft exists now, so a later failure opens it with the error rather than losing it.
    const failures = await uploadImages(project.id);
    if (failures.length) {
      toast.error(
        `${failures.length} of ${images.length} reference image${images.length === 1 ? '' : 's'} `
          + `failed to upload (${failures.join('; ')}). The content is made without ${failures.length === 1 ? 'it' : 'them'}.`
      );
    }
    setBusy('generate');
    try {
      await projectsApi.approveStrategy(project.id);
    } catch (err) {
      toast.error(`Your project is saved, but generating its content failed: ${errorMessage(err)}`);
      navigate(`/projects/${project.id}`, { replace: true });
      return;
    }
    const types = form.content_types;
    if (types.includes('Carousel') || types.includes('All')) {
      setBusy('studio');
      try {
        const access = await studioApi.access();
        if (access.available) {
          if (!failures.length) toast('Content generated. Design your carousel here.');
          // replace: the used ideas step gives way, so Back from here lands on the choices.
          navigate(`/projects/${project.id}/studio`, { replace: true });
          return;
        }
      } catch {
        // No studio here: the project page shows the carousel just the same.
      }
    }
    if (!failures.length) toast('Content generated.');
    navigate(`/projects/${project.id}`, { replace: true });
  };

  if (restoring) {
    return (
      <Layout kicker="AI ideation" title="Create content" onBack={back}>
        <Loader label="Opening your draft…" />
      </Layout>
    );
  }

  return (
    <Layout kicker="AI ideation" title="Create content" onBack={back}>
      {ideas || starting ? (
        <section className="card">
          <div className="card-head">
            <div>
              <span className="kicker kicker-brand">Ideas</span>
              <h2 className="card-title mt-4">Pick the idea to build on</h2>
            </div>
            <button type="button" className="btn btn-xs btn-ghost" disabled={Boolean(busy)} onClick={leaveIdeas}>Change choices</button>
          </div>
          <p className="fine mt-6">
            {form.topic.trim()} · {contentTypesLabel(form.content_types)}
            {makesCarousel(form.content_types) ? ` (${form.slide_count} slides)` : ''}
            {makesVideoScript(form.content_types) ? ` (${durationLabel(form.video_seconds)} video)` : ''} · {form.language} · {form.audience} · {form.tone}
          </p>
          <IdeaStack ideas={ideas || []} picked={picked} onPick={setPicked} onMore={fetchNextIdea}
            loading={busy === 'ideas' || busy === 'next'} refined={refined} />
          {error && <div className="banner banner-error mt-12">{error}</div>}
          <div className="idea-actions">
            <button type="button" className="btn btn-secondary btn-lg" disabled={Boolean(busy) || !ideas?.[picked]} onClick={() => setOverlay('refine')}>Refine</button>
            <button type="button" className="btn btn-primary btn-lg" disabled={Boolean(busy) || !ideas?.[picked]} onClick={accept}>Select idea &amp; generate content</button>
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
            {/* Every type can be picked together, so there's no separate "All". */}
            {OFFERED_CONTENT_TYPES.filter((t) => t.value !== 'All').map((t) => (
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
          <p className="note">{contentTypesOutput(form.content_types)} Pick as many types as you like.</p>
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

        {makesCarousel(form.content_types) && (
          <div>
            <div className="duration-head">
              <label className="label" htmlFor="slide-count">Carousel slides</label>
              <span className="duration-value">{form.slide_count} slides</span>
            </div>
            <input
              id="slide-count"
              type="range"
              className="duration-range"
              min={CAROUSEL_SLIDES.min}
              max={CAROUSEL_SLIDES.max}
              step={1}
              value={form.slide_count}
              onChange={(e) => set('slide_count', Number(e.target.value))}
              aria-valuetext={`${form.slide_count} slides`}
              style={{ '--fill': `${((form.slide_count - CAROUSEL_SLIDES.min) / (CAROUSEL_SLIDES.max - CAROUSEL_SLIDES.min)) * 100}%` }}
            />
            <div className="duration-scale" aria-hidden="true">
              <span>{CAROUSEL_SLIDES.min}</span>
              <span>{CAROUSEL_SLIDES.max}</span>
            </div>
            {templateDesigns > 0 && (
              <p className="note">
                {template.name} has {templateDesigns} slide designs. {form.slide_count > templateDesigns
                  ? 'The extra slides reuse its middle designs in turn.'
                  : form.slide_count < templateDesigns ? 'Some of its middle designs are left out.' : ''} It always opens on its cover and ends on its closing design.
              </p>
            )}
            <p className="note">Your contact details slide is added at the end on top of these and isn&apos;t counted.</p>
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

        {makesCarousel(form.content_types) && (
          <button type="button" className="picker-row" onClick={() => setOverlay('templates')}>
            <span>{template ? `Carousel template · ${template.name}` : 'Choose a carousel template (optional)'}</span>
            <ChevronRightIcon width={18} height={18} strokeWidth={2} />
          </button>
        )}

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

      {/* Ideas are written in the deck itself (IdeaLoader); everything else covers the page. */}
      {busy && busy !== 'ideas' && busy !== 'next' && (
        <Loader overlay {...{
          refine: { label: 'Refining this idea…', sub: 'Only the idea you picked changes, following your description.' },
          accept: { label: 'Setting up your project…', sub: 'Saving the idea and your reference images.' },
          generate: { label: 'Creating your content…', sub: 'Writing the copy and designing the images. This can take up to a minute.' },
          studio: { label: 'Opening the Content Studio…' },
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
          selectedId={form.template_id}
          onClose={() => setOverlay(null)}
          onPick={(t) => {
            setForm((f) => ({ ...f, template_id: t.id, content_types: templateFits(t.category, f.content_types) ? f.content_types : [...f.content_types.filter((x) => x !== 'All'), t.category] }));
            setOverlay(null);
            toast(t.layout || hasUploadedDesign(t)
              ? `Template “${t.name}” selected. The carousel will be made in its design.`
              : `Template “${t.name}” selected.`);
          }}
        />
      )}
    </Layout>
  );
}
