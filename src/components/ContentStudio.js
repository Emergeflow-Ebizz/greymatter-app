import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Layout from './Layout';
import Dialog from './Dialog';
import Loader from './Loader';
import { useToast } from '../context/ToastContext';
import { studioApi } from '../api';
import { errorMessage } from '../api/client';
import { LANGUAGES, specialistTitle } from '../lib/format';
import {
  BACKGROUND_COLOURS, CORNERS, DEFAULT_BACKGROUND_IMAGE, DEFAULT_LAYOUT, DESIGN_WIDTH, EXPORT_HEIGHT, EXPORT_WIDTH, FONT_GROUPS,
  GRADIENT_PRESETS, MIN_BOX_WIDTH, SCALE_RANGE, TEXT_COLOURS, backgroundCss, brandGradient, brandKit, continuity, cornerOrigin, describeBackground,
  describeSlideBackground, hslToHex, hueFromPointer, initialsOf, metrics, overlayColor, photoStrip, scrimColor, slideTextColor, textBox,
  textColorAdjusted, textWeights,
} from '../lib/studioDesign';
import { bodyFamily, fontStack, loadFontCss, randomFont } from '../lib/studioFonts';
import {
  BoldIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ExpandIcon, ItalicIcon, RedoIcon, ShuffleIcon, TrashIcon, UnderlineIcon, UndoIcon,
} from './Icons';
import { CarouselFullscreen, CarouselTrack } from './CarouselViewer';
import TemplateSlide from './templates/TemplateSlide';
import { ElementsContext, Movable, useElementColor } from './templates/parts';
import { ElementOverlay, HiddenElements, useElementGrab, useMovedInline, withElement } from './templates/ElementEditor';
import ClosingSlide, { DEFAULT_CLOSING_CTA, MAX_CLOSING_CTA, closingOn } from './ClosingSlide';
import { TEMPLATES, pictureAspect } from '../lib/carouselTemplates';
import { download, exportCarousel } from '../lib/slideExport';
import { MAX_KEYWORDS, captionKeywords, hasSource, isEnglishKeyword, withKeywords, withSource } from '../lib/caption';
import '../styles/studio.css';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LANGUAGE_LABEL = Object.fromEntries(LANGUAGES.map((l) => [l.value, l.label]));
const MAX_SLIDES = 10;
const MAX_BACKGROUND_IMAGES = 12;
const MAX_BACKGROUND_BYTES = 5 * 1024 * 1024;
const PICTURE_REGENERATION_CREDITS = 1; // the backend's PICTURE_REGENERATION_CREDITS
const BACKGROUND_REGENERATION_CREDITS = 2; // the backend's BACKGROUND_REGENERATION_CREDITS
const AUTOSAVE_MS = 1500; // a save starts this long after the last edit
const RETRY_MS = 5000; // and a failed one is tried again after this
const UNDO_GROUP_MS = 500; // edits closer together than this (typing, a drag) undo as one step
const MAX_UNDO = 100;
// The body PUT /studio/projects/{id} takes: one language's words, plus the shared design.
const saveBody = (language, content, design, templateId) => ({
  language, slides: content.slides, caption: content.caption, hashtags: content.hashtags, design, template_id: templateId,
});
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'carousel';

function AutoTextarea({ value, onChange, className, style, ariaLabel }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    ref.current.style.height = 'auto';
    ref.current.style.height = `${ref.current.scrollHeight}px`;
  }, [value, style]);
  return <textarea ref={ref} rows={1} aria-label={ariaLabel} className={className} style={style} value={value} onChange={(e) => onChange(e.target.value)} />;
}

// The live slide: background (or the slide's own photo), kicker, draggable text, footer,
// logo and photo badges. All geometry comes from metrics(), shared with the PNG export.
// `readOnly` draws the same slide without the move/resize/edit handles (project page).
// `count` is the carousel's length: each slide is drawn as one panel of a wider design, so
// the background, a line and rings run on across the slide edges (continuity()).
const HANDLES = ['tl', 'tr', 'ml', 'mr', 'bl', 'br'];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, step) => Math.round(v / step) * step;

// The continuity line and rings, a movable element ('flow') whose colour override paints them.
function FlowLines({ c, width, height, m, color, accent }) {
  const over = useElementColor('flow');
  const ink = over || color;
  const ring = over || accent;
  return (
    <Movable id="flow" kind="line">
      <svg className="slide-flow" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
        {c.rings.map((r) => (
          <circle key={r.cx} cx={r.cx} cy={r.cy} r={r.r} fill="none" stroke={ring} strokeOpacity={0.55} strokeWidth={c.line * 1.6} />
        ))}
        <line x1={c.threadFrom} x2={c.threadTo} y1={c.threadY} y2={c.threadY} stroke={ink} strokeOpacity={0.45} strokeWidth={c.line} />
        <circle cx={c.station} cy={c.threadY} r={c.line * 2.4} fill={ring} />
        {c.stop !== null && <circle cx={c.stop} cy={c.threadY} r={c.line * 3.2} fill={ink} />}
        {c.arrow && (
          <path d={`M ${width - m.pad * 1.1} ${c.threadY - m.pad * 0.4} L ${width - m.pad * 0.6} ${c.threadY} L ${width - m.pad * 1.1} ${c.threadY + m.pad * 0.4}`}
            fill="none" stroke={ink} strokeOpacity={0.8} strokeWidth={c.line * 1.4} strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
    </Movable>
  );
}

// Its design elements (kicker, flow line, footer, logo and photo badges) take the slide's
// `elements` overrides; with `onElementChange` they're selected and moved in place.
export function SlideCanvas({
  slide, index, count = 1, design, kit, brand, backgroundUrl, editing = false, readOnly = false, kicker = true, onText, onLayout, onEdit,
  selectedElement = null, onSelectElement, onElementChange,
}) {
  const frame = useRef(null);
  const interactive = Boolean(!readOnly && onElementChange);
  const elements = slide.elements;
  const grab = useElementGrab({ rootRef: frame, elements, onSelect: onSelectElement, onChange: onElementChange });
  const boxRef = useRef(null);
  const [width, setWidth] = useState(DESIGN_WIDTH);
  const [drag, setDrag] = useState(null);
  const [resize, setResize] = useState(null);
  // A logo/photo that fails to load shows initials instead of a broken-image icon.
  const [broken, setBroken] = useState({});
  useEffect(() => setBroken({}), [brand.logoUrl, brand.photoUrl]);
  useEffect(() => { loadFontCss([design.font_family, bodyFamily(design.font_family)]); }, [design.font_family]);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || DESIGN_WIDTH));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = width / DESIGN_WIDTH;
  const height = (width * EXPORT_HEIGHT) / EXPORT_WIDTH;
  const elementsValue = useMemo(() => ({
    elements: elements || {}, size: { w: width, h: height }, grab: interactive ? grab : null, selected: interactive ? selectedElement : null,
  }), [elements, width, height, interactive, grab, selectedElement]);
  useMovedInline(frame, [elements, width]);
  const m = metrics(scale, design);
  const color = slideTextColor(design, kit, backgroundUrl ? slide : { ...slide, background_image: null });
  const layout = slide.layout || DEFAULT_LAYOUT;
  // A single post has no slide number.
  const kickerCorner = kicker && ['tl', 'tr'].find((c) => c !== design.logo_position && c !== design.photo_position);
  const footerLeft = design.photo_position === 'bl' ? m.pad * 1.5 + m.photo : design.logo_position === 'bl' ? m.pad * 1.5 + m.logo : m.pad;

  const box = textBox(slide.layout, width, height, m);
  const weights = textWeights(slide.text_style, design.font_family);
  const pct = (v, total) => round(clamp((v / total) * 100, 0, 92), 0.1);

  const onPointerDown = (e) => {
    if (editing || readOnly) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: e.clientX, y: e.clientY, start: layout });
  };
  const onPointerMove = (e) => {
    if (!drag) return;
    onLayout({
      ...drag.start,
      x: round(clamp(drag.start.x + ((e.clientX - drag.x) / width) * 100, 0, 92), 0.1),
      y: round(clamp(drag.start.y + ((e.clientY - drag.y) / height) * 100, 0, 92), 0.1),
    });
  };

  // Six handles: the sides change the box's width (the text re-wraps); the corners resize
  // the whole box, text included, keeping the opposite corner where it was.
  const startResize = (handle) => (e) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const el = boxRef.current;
    setResize({ handle, x: e.clientX, left: box.left, top: box.top, w: el.offsetWidth, h: el.offsetHeight, scale: layout.scale ?? 1 });
  };
  const onResizeMove = (e) => {
    if (!resize) return;
    const r = resize;
    const fromLeft = r.handle.endsWith('l');
    const corner = r.handle[0] !== 'm';
    const dx = e.clientX - r.x;
    let w = clamp(fromLeft ? r.w - dx : r.w + dx, (MIN_BOX_WIDTH / 100) * width, fromLeft ? r.left + r.w : width - r.left);
    let factor = 1;
    let { scale } = r;
    if (corner) {
      scale = round(clamp(r.scale * (w / r.w), ...SCALE_RANGE), 0.01);
      factor = scale / r.scale;
      w = r.w * factor;
    }
    const left = fromLeft ? r.left + r.w - w : r.left;
    const top = r.handle[0] === 't' ? r.top + r.h * (1 - factor) : r.top;
    onLayout({
      x: pct(left, width),
      y: pct(top, height),
      w: round(clamp((w / width) * 100, MIN_BOX_WIDTH, 100), 0.1),
      scale,
    });
  };

  const badge = (corner, size) => {
    const { x, y } = cornerOrigin(corner, size, width, height, m.pad);
    return { left: x, top: y, width: size, height: size };
  };
  const bodyFont = fontStack(bodyFamily(design.font_family));
  const photo = backgroundUrl ? slide.background_image : null;
  const strip = photoStrip(photo);
  const c = continuity(index, count, width, height, m);
  // A gradient is one wide strip behind the whole carousel; this slide shows its own stretch.
  const fill = backgroundCss(design.background, kit);
  const backgroundStyle = !fill.startsWith('linear-gradient') ? { backgroundColor: fill } : {
    backgroundImage: fill,
    ...(count > 1 ? { backgroundSize: `${count * 100}% 100%`, backgroundPosition: `${(index / (count - 1)) * 100}% 0` } : {}),
  };

  return (
    <ElementsContext.Provider value={elementsValue}>
    <div ref={frame} className={`slide-canvas ${readOnly ? 'readonly' : ''} ${interactive ? 'elements-on' : ''}`}
      style={{ ...backgroundStyle, color }} aria-label={`Slide ${index + 1} canvas`}
      onPointerDown={interactive ? () => onSelectElement?.(null) : undefined}>
      {photo && (
        <>
          <img className="slide-photo" src={backgroundUrl} alt="" draggable={false}
            style={{ width: `${strip.span * 100}%`, left: `${-strip.part * 100}%` }} />
          <span className="slide-photo-tint" style={{ background: overlayColor(photo) }} />
        </>
      )}
      {count > 1 && <FlowLines c={c} width={width} height={height} m={m} color={color} accent={kit.accent} />}
      {kickerCorner && (
        <Movable id="kicker" kind="text">
          <span
            className="slide-kicker"
            style={{ fontSize: m.kicker, top: m.pad + m.kicker * 0.4, ...(kickerCorner === 'tl' ? { left: m.pad } : { right: m.pad }) }}
          >
            {count > 1 ? `${index + 1} / ${count}` : `SLIDE ${index + 1}`}
          </span>
        </Movable>
      )}

      <div
        ref={boxRef}
        className={`slide-text ${drag ? 'dragging' : ''} ${resize ? 'resizing' : ''} ${editing ? 'editing' : ''} ${photo ? 'on-photo' : ''}`}
        style={{
          left: box.left, top: box.top, width: box.width,
          ...(photo ? { '--scrim': scrimColor(photo), '--scrim-pad': `${m.pad * 0.75}px`, '--scrim-r': `${m.pad * 0.6}px` } : {}),
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
        onDoubleClick={() => !editing && !readOnly && onEdit()}
        title={editing || readOnly ? undefined : 'Drag to move · double-click to edit'}
        aria-label="Slide text"
      >
        {!editing && !readOnly && HANDLES.map((h) => (
          <span key={h} className={`box-handle ${h}`} aria-label={`Resize from ${h}`} role="presentation"
            onPointerDown={startResize(h)} onPointerMove={onResizeMove}
            onPointerUp={() => setResize(null)} onPointerCancel={() => setResize(null)} />
        ))}
        {editing ? (
          <>
            <AutoTextarea
              ariaLabel="Slide heading"
              className="slide-edit slide-heading"
              style={{ fontSize: box.heading, fontFamily: fontStack(design.font_family), fontWeight: weights.heading, fontStyle: weights.italic ? 'italic' : 'normal', textDecoration: weights.underline ? 'underline' : 'none' }}
              value={slide.heading}
              onChange={(heading) => onText({ heading })}
            />
            <AutoTextarea
              ariaLabel="Slide body"
              className="slide-edit slide-body"
              style={{ fontSize: box.body, fontFamily: bodyFont, marginTop: box.gap, fontWeight: weights.body, fontStyle: weights.italic ? 'italic' : 'normal', textDecoration: weights.underline ? 'underline' : 'none' }}
              value={slide.body || ''}
              onChange={(body) => onText({ body })}
            />
          </>
        ) : (
          <>
            <div className="slide-heading" style={{ fontSize: box.heading, fontFamily: fontStack(design.font_family), fontWeight: weights.heading, fontStyle: weights.italic ? 'italic' : 'normal', textDecoration: weights.underline ? 'underline' : 'none' }}>{slide.heading}</div>
            {slide.body && <div className="slide-body" style={{ fontSize: box.body, fontFamily: bodyFont, marginTop: box.gap, fontWeight: weights.body, fontStyle: weights.italic ? 'italic' : 'normal', textDecoration: weights.underline ? 'underline' : 'none' }}>{slide.body}</div>}
          </>
        )}
      </div>

      {design.doctor_name !== false && (
        <Movable id="footer" kind="text">
          <span className="slide-footer" style={{ left: footerLeft, fontSize: m.footer, bottom: m.pad + m.photo / 2 - m.footer * 0.6 }}>{brand.footer}</span>
        </Movable>
      )}

      {design.logo_position !== 'hidden' && (
        <Movable id="logo" kind="image">
          <span className="slide-badge logo" style={{ ...badge(design.logo_position, m.logo), borderRadius: m.logo * 0.22, fontSize: m.logo * 0.32 }}>
            {brand.logoUrl && !broken.logo ? <img src={brand.logoUrl} alt="" onError={() => setBroken((b) => ({ ...b, logo: true }))} /> : brand.clinicInitials}
          </span>
        </Movable>
      )}
      {design.photo_position !== 'hidden' && (
        <Movable id="photo" kind="image">
          <span className="slide-badge photo" style={{ ...badge(design.photo_position, m.photo), borderWidth: m.ring, fontSize: m.photo * 0.32 }}>
            {brand.photoUrl && !broken.photo ? <img src={brand.photoUrl} alt="" onError={() => setBroken((b) => ({ ...b, photo: true }))} /> : brand.doctorInitials}
          </span>
        </Movable>
      )}
      {interactive && selectedElement && (
        <ElementOverlay frameRef={frame} rootRef={frame} id={selectedElement} elements={elements} version={width}
          onChange={onElementChange} onSelect={onSelectElement} />
      )}
    </div>
    </ElementsContext.Provider>
  );
}

// A side panel that opens and closes from its header.
function Collapsible({ title, meta, children }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={`studio-panel collapsible ${open ? 'open' : ''}`}>
      <button type="button" className="collapse-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="kicker">{title}</span>
        {meta && <span className="collapse-meta">{meta}</span>}
        <ChevronDownIcon className="collapse-chev" width={16} height={16} strokeWidth={2} />
      </button>
      {open && <div className="collapse-body">{children}</div>}
    </section>
  );
}

function Placement({ label, value, other, otherName, onPick }) {
  return (
    <div style={{ marginTop: 10 }}>
      <span className="place-label">{label}</span>
      <div className="place-grid">
        {CORNERS.map(([key, name]) => {
          const taken = key !== 'hidden' && key === other;
          return (
            <button key={key} type="button" className={`place-btn ${value === key ? 'on' : ''}`} disabled={taken} onClick={() => onPick(key)}>
              {name}{taken ? ` · ${otherName}` : ''}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// The doctor's name line, initials and images drawn on every slide.
export function brandLockup(doctor) {
  return {
    footer: [doctor.name, specialistTitle(doctor.specialization)].filter(Boolean).join(' · '),
    clinicInitials: initialsOf(doctor.clinic_name || doctor.name),
    doctorInitials: initialsOf(doctor.name),
    logoUrl: doctor.logo_url,
    photoUrl: doctor.photo_url,
    // For designed templates, which show the doctor's name and specialty on their own.
    name: doctor.name || '',
    role: specialistTitle(doctor.specialization),
    clinic: doctor.clinic_name || '',
  };
}

export default function ContentStudio() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [ws, setWs] = useState(null);
  const [error, setError] = useState('');
  const [language, setLanguage] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [design, setDesign] = useState(null);
  const [templateId, setTemplateId] = useState(null);
  const [active, setActive] = useState(0);
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  // A designed template's picture menu: the slide whose picture was clicked.
  const [pictureMenu, setPictureMenu] = useState(null);
  const pictureInput = useRef(null);
  const [busy, setBusy] = useState(null);
  const [hue, setHue] = useState(212);
  const [confirmVariant, setConfirmVariant] = useState(null);
  const [variantTarget, setVariantTarget] = useState('');
  // The caption's keywords box: what's typed, and why it was refused (English only).
  const [keywordDraft, setKeywordDraft] = useState('');
  const [keywordError, setKeywordError] = useState('');
  // The doctor changed the keywords since the caption was written: offer to write it around them.
  const [keywordsChanged, setKeywordsChanged] = useState(false);
  useEffect(() => setKeywordsChanged(false), [language]);
  const fileInput = useRef(null);
  // The design element selected on the slide in view (ElementEditor), by its id.
  const [selectedEl, setSelectedEl] = useState(null);
  useEffect(() => setSelectedEl(null), [active, language]);

  // Auto-save: every edit is saved about 1.5s after the last one, one save at a time. What was
  // last saved, per language, is kept as the exact body sent, so a change is never saved twice
  // and a save never runs for nothing. 'saved' | 'pending' | 'saving' | 'error'.
  const [saveStatus, setSaveStatus] = useState('saved');
  const sent = useRef({});
  const saving = useRef(null);
  const timer = useRef(null);
  const latest = useRef({});
  latest.current = { language, drafts, design, templateId, ws };

  // Undo and redo: each change to the words, the design or the template is a step, and a run
  // of changes close together (typing, a drag) is one step. Anything from the server (opening,
  // regenerating, the image library) or a language switch starts the history afresh, so an
  // undo never points a slide at an image the server has let go. Each state taken from the
  // server is marked as such (`adopted`), not flagged once: two loads close together (React's
  // development double-load) must both start afresh, whichever order their effects run in.
  const history = useRef({ past: [], future: [], current: null, at: 0 });
  const adopted = useRef(new WeakSet());
  const [, setHistoryTick] = useState(0);
  useEffect(() => {
    const h = history.current;
    const now = { drafts, design, templateId };
    const unchanged = h.current && h.current.drafts === drafts && h.current.design === design && h.current.templateId === templateId;
    if (unchanged) return;
    // Fresh when the drafts have just become a state from the server (not when an undo went
    // back to one and something else changed since).
    if (!h.current || (h.current.drafts !== drafts && adopted.current.has(drafts))) Object.assign(h, { past: [], future: [] });
    else {
      const t = Date.now();
      if (t - h.at > UNDO_GROUP_MS) h.past = [...h.past.slice(1 - MAX_UNDO), h.current];
      h.future = [];
      h.at = t;
    }
    h.current = now;
    setHistoryTick((n) => n + 1);
  }, [drafts, design, templateId]);
  useEffect(() => {
    Object.assign(history.current, { past: [], future: [] });
    setHistoryTick((n) => n + 1);
  }, [language]);
  const step = useCallback((from) => {
    const h = history.current;
    if (!h[from].length) return;
    const target = from === 'past' ? h.past[h.past.length - 1] : h.future[0];
    if (from === 'past') Object.assign(h, { past: h.past.slice(0, -1), future: [h.current, ...h.future] });
    else Object.assign(h, { future: h.future.slice(1), past: [...h.past, h.current] });
    Object.assign(h, { current: target, at: 0 });
    setDrafts(target.drafts);
    setDesign(target.design);
    setTemplateId(target.templateId);
    setEditing(false);
    setSelectedEl(null);
    setHistoryTick((n) => n + 1);
  }, []);
  const undo = useCallback(() => step('past'), [step]);
  const redo = useCallback(() => step('future'), [step]);
  // Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y), except while typing, where the field's own undo runs.
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) undo();
      else if ((key === 'z' && e.shiftKey) || key === 'y') redo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  // Adopt a workspace from the server as the new saved state.
  const adopt = useCallback((next, keep = {}) => {
    setWs(next);
    setDrafts((current) => {
      const merged = { ...next.content, ...keep.drafts, ...(keep.mergeCaption ? { [keep.mergeCaption]: { ...current[keep.mergeCaption], caption: next.content[keep.mergeCaption].caption, hashtags: next.content[keep.mergeCaption].hashtags } } : {}) };
      adopted.current.add(merged);
      return merged;
    });
    if (!keep.design) setDesign(next.design);
    if (!keep.template) setTemplateId(next.project.template_id ?? null);
    sent.current = Object.fromEntries(Object.entries(next.content).map(([lang, c]) => [
      lang, JSON.stringify(saveBody(lang, c, next.design, next.project.template_id ?? null)),
    ]));
  }, []);

  const pendingBody = () => {
    const { language: lang, drafts: all, design: d, templateId: t } = latest.current;
    const body = lang && all[lang] && d ? saveBody(lang, all[lang], d, t ?? null) : null;
    return body && JSON.stringify(body) !== sent.current[lang] ? body : null;
  };

  // Saves what's pending now, and again if more changed meanwhile. Resolves true once
  // everything is saved, false if a save failed (it's retried shortly).
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (saving.current) {
      saving.current.again = true;
      return saving.current.promise;
    }
    const run = { again: false };
    saving.current = run;
    run.promise = (async () => {
      let ok = true;
      do {
        run.again = false;
        const body = pendingBody();
        if (!body) continue;
        setSaveStatus('saving');
        try {
          const next = await studioApi.save(id, body);
          sent.current[body.language] = JSON.stringify(body);
          // Only the server's view of the project (status, variants, images); the drafts
          // on screen stay as they are, so typing during a save is never undone.
          setWs(next);
        } catch (e) {
          ok = false;
          setSaveStatus((was) => {
            if (was !== 'error') toast.error(`Couldn't save your changes: ${errorMessage(e)}`);
            return 'error';
          });
        }
      } while (ok && run.again);
      saving.current = null;
      if (ok) setSaveStatus(pendingBody() ? 'pending' : 'saved');
      else timer.current = setTimeout(() => flush(), RETRY_MS);
      return ok;
    })();
    return run.promise;
  }, [id, toast]); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounced: a save starts once the edits pause.
  useEffect(() => {
    if (!ws || !pendingBody()) return;
    setSaveStatus((s) => (s === 'error' || s === 'saving' ? s : 'pending'));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(), AUTOSAVE_MS);
  }, [drafts, design, templateId, language, ws, flush]); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the studio (any route) saves what's pending; closing the tab tries to, and asks
  // first while something is still unsaved.
  useEffect(() => () => {
    clearTimeout(timer.current);
    if (pendingBody()) flush();
  }, [flush]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const warn = (e) => {
      if (!pendingBody() && !saving.current) return;
      flush();
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [flush]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    studioApi.workspace(id)
      .then((next) => {
        adopt(next);
        setLanguage(next.project.language);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id, adopt]);

  const content = language ? drafts[language] : null;

  const kit = useMemo(() => (ws ? brandKit(ws.settings) : null), [ws]);
  const brand = useMemo(() => (ws ? brandLockup(ws.doctor) : null), [ws]);

  // Opened from the project page: step back to it. Opened straight after creating
  // (or by link): swap the studio for the project page, so Back from there goes further back.
  const leave = (studioLanguage) => {
    if (location.state?.fromProject) navigate(-1);
    else navigate(`/projects/${id}`, { replace: true, state: { studioLanguage } });
  };

  // Back to the project once everything is saved (a failed save asks first).
  const back = async () => {
    const ok = await flush();
    if (!ok && !window.confirm('Your latest changes could not be saved yet. Leave the studio anyway?')) return;
    leave(latest.current.language);
  };

  if (!ws || !language) {
    return (
      <Layout kicker="Desktop editing" title="Content Studio" onBack={() => leave()} sidebarClosed>
        {error ? <div className="banner banner-error">{error}</div> : <Loader label="Opening the studio…" />}
      </Layout>
    );
  }

  const { project } = ws;
  if (!content) {
    return (
      <Layout kicker="Desktop editing" title="Content Studio" onBack={back} sidebarClosed>
        <div className="banner">Generate the content on the project page to make the carousel, then design it here.</div>
        <button className="btn btn-primary" onClick={() => leave()}>Go to project</button>
      </Layout>
    );
  }

  const slides = content.slides;
  // The closing slide sits after the last one (not a slide of its own: not counted, not edited here).
  const showClosing = closingOn(design);
  const total = slides.length + (showClosing ? 1 : 0);
  const onClosing = showClosing && active >= slides.length;
  const index = Math.min(active, slides.length - 1);
  const trackIndex = onClosing ? slides.length : index;
  const slide = slides[index];
  const template = ws.templates.find((t) => t.id === templateId);
  const approved = ['Approved', 'Exported'].includes(project.status);
  const variant = (lang) => ws.variants.find((v) => v.language === lang);

  const setContent = (patch) => setDrafts((d) => ({ ...d, [language]: { ...d[language], ...patch } }));
  const setSlide = (patch) => setContent({ slides: slides.map((s, i) => (i === index ? { ...s, ...patch } : s)) });
  const patchDesign = (patch) => setDesign((d) => ({ ...d, ...patch }));
  // One design element of slide `i` (from the current drafts, so a drag never works on a stale copy).
  const setElement = (i, elId, el) => setDrafts((d) => {
    const c = d[language];
    return { ...d, [language]: { ...c, slides: c.slides.map((s, k) => (k === i ? withElement(s, elId, el) : s)) } };
  });
  const elementProps = (i) => ({
    selectedElement: selectedEl, onSelectElement: setSelectedEl, onElementChange: (elId, el) => setElement(i, elId, el),
  });

  const addSlide = () => {
    setContent({ slides: [...slides, { heading: 'New slide', body: '' }] });
    setActive(slides.length);
    setEditing(true);
  };
  const deleteSlide = () => {
    setContent({ slides: slides.filter((_, i) => i !== index) });
    setActive(Math.max(0, index - 1));
    setEditing(false);
  };
  // null, as the server stores "template default position and size" - not a missing key.
  const resetPosition = () => setSlide({ layout: null });
  const go = (i) => {
    setActive(clamp(i, 0, total - 1));
    setEditing(false);
  };
  const isOn = { bold: false, italic: false, underline: false, ...slide.text_style };
  // Back to null once all three are off, as the server stores "regular".
  const toggleStyle = (key) => {
    const next = { bold: isOn.bold, italic: isOn.italic, underline: isOn.underline, [key]: !isOn[key] };
    setSlide({ text_style: next.bold || next.italic || next.underline ? next : null });
  };

  // The caption's keywords line and source line (lib/caption.js).
  const keywords = captionKeywords(content.caption);
  const sourceOn = hasSource(content.caption, ws.source_line);
  const setKeywords = (list) => {
    setContent({ caption: withKeywords(content.caption, list) });
    setKeywordsChanged(true);
  };
  const addKeyword = (text) => {
    const keyword = text.trim().replace(/\s+/g, ' ');
    if (!keyword) return;
    if (!isEnglishKeyword(keyword)) {
      setKeywordError('Type keywords in English (letters and numbers), even for a Hindi or Marathi caption.');
      return;
    }
    setKeywordError('');
    setKeywordDraft('');
    if (keywords.some((k) => k.toLowerCase() === keyword.toLowerCase()) || keywords.length >= MAX_KEYWORDS) return;
    setKeywords([...keywords, keyword]);
  };
  const suggestions = (ws.keyword_suggestions || []).filter((k) => !keywords.some((x) => x.toLowerCase() === k.toLowerCase()));

  // Regenerating replaces only the caption; other unsaved edits on this language stay, and
  // so do the keywords and the source choice made here. The new caption is written around the
  // keywords on screen (the profile's, when none were ever set here).
  const regenerateCaption = async () => {
    setBusy('caption');
    try {
      const next = await studioApi.regenerateCaption(project.id, language, keywordsChanged || keywords.length ? keywords : undefined);
      const fresh = next.content[language];
      const caption = withSource(withKeywords(fresh.caption, keywords), ws.source_line, sourceOn);
      next.content = { ...next.content, [language]: { ...fresh, caption } };
      adopt(next, { design: true, template: true, mergeCaption: language, drafts: Object.fromEntries(Object.entries(drafts).filter(([l]) => l !== language)) });
      setKeywordsChanged(false);
      toast(keywords.length ? 'New caption written around your keywords (4 AI credits).' : 'New caption generated (4 AI credits).');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const switchLanguage = async (lang) => {
    if (lang === language) return;
    if (!(await flush())) {
      toast.error('Your changes are not saved yet. Try again in a moment.');
      return;
    }
    const v = variant(lang);
    if (v.locked) {
      toast.error(`${lang} versions need a PRO plan.`);
      return;
    }
    if (!v.exists) setConfirmVariant(lang);
    else {
      setLanguage(lang);
      setActive(0);
      setEditing(false);
    }
  };

  const createVariant = async (lang) => {
    setConfirmVariant(null);
    if (!(await flush())) {
      toast.error('Your changes are not saved yet. Try again in a moment.');
      return;
    }
    setVariantTarget(lang);
    setBusy('variant');
    try {
      const next = await studioApi.createVariant(project.id, lang);
      adopt(next);
      setLanguage(lang);
      setActive(0);
      toast(`${lang} version written (4 AI credits). Review the wording; your edits save automatically.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  // --- Background photos -------------------------------------------------------------
  const backgroundUrls = Object.fromEntries(ws.background_images.map((img) => [img.id, img.url]));
  const slidePhoto = slide.background_image && backgroundUrls[slide.background_image.image_id] ? slide.background_image : null;
  const photoUrl = (s) => (s.background_image && backgroundUrls[s.background_image.image_id]) || null;
  // A designed template draws its own slides; its pictures are studio images too.
  const layout = ws.template_layout;
  const pictureUrl = (s) => (s.template?.image && backgroundUrls[s.template.image.image_id]) || null;
  const templateSlide = (i, editable) => (
    <TemplateSlide layout={layout} slide={slides[i]} index={i} count={slides.length} brand={brand} design={design} kit={kit}
      pictureUrl={pictureUrl(slides[i])} backgroundUrl={photoUrl(slides[i])} editable={editable}
      onChange={(next) => setContent({ slides: slides.map((x, k) => (k === i ? next : x)) })}
      onPicture={(k) => setPictureMenu(k)} {...(editable ? elementProps(i) : {})} />
  );
  // The closing slide carries on from the last slide's background.
  const lastSlide = { slide: slides[slides.length - 1], index: slides.length - 1, count: slides.length, photoUrl: photoUrl(slides[slides.length - 1]) };
  const closingSlide = <ClosingSlide doctor={ws.doctor || {}} design={design} kit={kit} layout={layout} last={lastSlide} />;
  // Every other slide of the strip, as it will export (only the one in view is editable).
  const viewSlide = (i) => (i >= slides.length ? closingSlide : layout ? templateSlide(i, false) : (
    <SlideCanvas slide={slides[i]} index={i} count={slides.length} design={design} kit={kit} brand={brand}
      backgroundUrl={photoUrl(slides[i])} readOnly />
  ));
  // After the server cleared unused AI images: any draft still pointing at one lets it go.
  const withoutUnknown = (known) => (x) => {
    let out = x;
    if (out.background_image && !known.has(out.background_image.image_id)) out = { ...out, background_image: null };
    if (out.template?.image && !known.has(out.template.image.image_id)) out = { ...out, template: { ...out.template, image: null } };
    return out;
  };
  const setPhoto = (patch) => setSlide({ background_image: patch && { ...DEFAULT_BACKGROUND_IMAGE, ...slide.background_image, ...patch } });
  // One picture laid across every slide, left to right, so the carousel reads as one design.
  const photoAcrossSlides = () => setContent({
    slides: slides.map((s, i) => ({ ...s, background_image: { ...slide.background_image, span: slides.length, part: i } })),
  });
  // Library changes keep every unsaved edit; only the image list comes from the server.
  const adoptLibrary = (next, currentDrafts) => adopt(next, { design: true, template: true, drafts: currentDrafts });

  const uploadPhoto = async (file) => {
    if (!file) return;
    if (file.size > MAX_BACKGROUND_BYTES) {
      toast.error('Background images must be smaller than 5MB.');
      return;
    }
    setBusy('photo');
    try {
      const next = await studioApi.uploadBackground(project.id, file);
      const added = next.background_images[next.background_images.length - 1];
      const background = { ...DEFAULT_BACKGROUND_IMAGE, ...slide.background_image, image_id: added.id, span: 1, part: 0 };
      adoptLibrary(next, {
        ...drafts,
        [language]: { ...content, slides: slides.map((s, i) => (i === index ? { ...s, background_image: background } : s)) },
      });
      toast(`Added behind slide ${index + 1}.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const removePhoto = async (image) => {
    if (!window.confirm(`Remove ${image.original_filename || 'this image'} from the project's backgrounds?`)) return;
    setBusy('photo');
    try {
      const next = await studioApi.deleteBackground(project.id, image.id);
      // The server only checks saved slides; drop it from unsaved ones too, or Save would fail.
      const strip = (s) => (s.background_image?.image_id === image.id ? { ...s, background_image: null } : s);
      adoptLibrary(next, Object.fromEntries(Object.entries(drafts).map(([l, c]) => [l, { ...c, slides: c.slides.map(strip) }])));
      toast('Background image removed.');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  // New AI backgrounds for the slides as they are now (unsaved words included). They land in
  // this draft only; Save to project keeps them, like any other edit here.
  const regenerateBackgrounds = async () => {
    const message = `Design new AI backgrounds for these ${slides.length} slide${slides.length === 1 ? '' : 's'}? `
      + `The words stay as they are. This uses ${BACKGROUND_REGENERATION_CREDITS} AI credits and 1 image.`;
    if (!window.confirm(message)) return;
    setBusy('backgrounds');
    try {
      const { workspace, slide_backgrounds: laid } = await studioApi.regenerateBackgrounds(project.id, language, slides);
      // Unused AI pictures were cleared on the server; drop any other draft still pointing at one.
      const keepKnown = withoutUnknown(new Set(workspace.background_images.map((img) => img.id)));
      const next = Object.fromEntries(Object.entries(drafts).map(([l, c]) => [l, { ...c, slides: c.slides.map(keepKnown) }]));
      next[language] = { ...content, slides: slides.map((s, i) => ({ ...s, background_image: laid[i] || null })) };
      adoptLibrary(workspace, next);
      toast('New backgrounds are on the canvas.');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const setPicture = (i, image) => ({ ...content, slides: slides.map((x, k) => (k === i ? { ...x, template: { ...x.template, image } } : x)) });

  // "Regenerate image": a new picture for one slide's picture box, for its current words.
  const regeneratePicture = async (i) => {
    setPictureMenu(null);
    if (!window.confirm(`Make a new picture for slide ${i + 1}? Only this picture changes. `
      + `This uses ${PICTURE_REGENERATION_CREDITS} AI credit and 1 image.`)) return;
    setBusy('picture');
    try {
      const { workspace, image } = await studioApi.regeneratePicture(project.id, language, slides, i);
      const keepKnown = withoutUnknown(new Set(workspace.background_images.map((img) => img.id)));
      const next = Object.fromEntries(Object.entries(drafts).map(([l, c]) => [l, { ...c, slides: c.slides.map(keepKnown) }]));
      next[language] = setPicture(i, image);
      adoptLibrary(workspace, next);
      toast(`New picture on slide ${i + 1}.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const uploadPicture = async (i, file) => {
    setPictureMenu(null);
    if (!file) return;
    if (file.size > MAX_BACKGROUND_BYTES) {
      toast.error('Pictures must be smaller than 5MB.');
      return;
    }
    setBusy('picture');
    try {
      const next = await studioApi.uploadBackground(project.id, file);
      const added = next.background_images[next.background_images.length - 1];
      adoptLibrary(next, { ...drafts, [language]: setPicture(i, { image_id: added.id }) });
      toast(`Picture added to slide ${i + 1}.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  // The template's own look again: no photos, no brand colours (free).
  const useTemplateDesign = () => {
    setContent({ slides: slides.map((x) => ({ ...x, background_image: null })) });
    patchDesign({ background: { kind: 'template' } });
    toast('Back to the template design.');
  };

  // No photos: every slide of this language on the doctor's brand gradient (free).
  const brandBackground = brandGradient(ws.settings?.brand_preferences);
  const useBrandGradient = () => {
    setContent({ slides: slides.map((s) => ({ ...s, background_image: null })) });
    patchDesign({ background: brandBackground });
    toast('Slides now use your brand gradient.');
  };

  // A colour or gradient picked in the studio fills every slide exactly as chosen: the photos
  // come off every slide (in every language, as the design is shared) so nothing covers it,
  // and a designed template's own background steps aside. Undo brings the photos back.
  const applyBackground = (background) => {
    const covered = Object.values(drafts).some((c) => c.slides.some((s) => s.background_image));
    if (covered) {
      setDrafts((d) => Object.fromEntries(Object.entries(d).map(([l, c]) => [
        l, { ...c, slides: c.slides.map((s) => (s.background_image ? { ...s, background_image: null } : s)) },
      ])));
      toast('Background photos are off so your colour shows. Undo brings them back.');
    }
    patchDesign({ background });
  };

  const runExport = async (preset) => {
    setBusy(preset);
    try {
      // Pending edits are saved first; saving approved content sends it back to review.
      if (!(await flush())) throw new Error('your latest changes could not be saved');
      if (!['Approved', 'Exported'].includes(latest.current.ws?.project.status)) {
        toast.error('Your changes sent the content back to review. Approve it on the project page to export.');
        return;
      }
      const zip = await exportCarousel({
        slides, design, kit, brand, backgroundUrls, caption: content.caption, hashtags: [], templateLayout: layout,
        includeCaption: preset === 'instagram', fileStem: `${slug(project.name)}-${language.toLowerCase()}`, doctor: ws.doctor || null,
      });
      download(zip, `${slug(project.name)}-${language.toLowerCase()}-${preset === 'instagram' ? 'instagram' : 'png-set'}.zip`);
      const files = slides.length + (showClosing ? 1 : 0);
      toast(`Exported ${files} slide${files === 1 ? '' : 's'}${preset === 'instagram' ? ' with caption' : ''}.`);
    } catch (e) {
      toast.error(`Export failed: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };
  const exportBlocked = !approved ? 'Approve the content on the project page to export.' : null;

  const status = {
    saved: ['saved', 'All changes saved'],
    pending: ['saving', 'Saving…'],
    saving: ['saving', 'Saving…'],
    error: ['error', 'Save failed, retrying'],
  }[saveStatus];
  const textIsAuto = design.text_color === 'auto';
  const gradientFromHue = { kind: 'gradient', from_color: kit.primary, to_color: hslToHex(hue), angle: 160 };

  const pickHue = (e) => setHue(hueFromPointer(e));
  const brandColours = [...new Set((ws.settings?.brand_preferences?.brand_colors || []).map((c) => c.toUpperCase()))];
  // Every gradient the doctor picked (several at sign-up), besides the main one above.
  const brandGradients = (ws.settings?.brand_preferences?.brand_gradients || [])
    .map((g) => ({ kind: 'gradient', from_color: g.from_color, to_color: g.to_color, angle: g.angle ?? 160 }))
    .filter((g) => !same(g, brandBackground));
  // The gradients the doctor picked themselves (the main one first), for the Your colours panel.
  const pickedGradients = (ws.settings?.brand_preferences?.brand_gradient || brandGradients.length) ? [brandBackground, ...brandGradients] : [];
  const solidOn = (hex) => design.background.kind === 'solid' && design.background.color?.toUpperCase() === hex;
  // The background in words, naming the doctor's own gradients as theirs.
  const mine = [brandBackground, ...brandGradients].findIndex((g) => same(g, design.background));
  const backgroundName = mine < 0 ? describeBackground(design.background) : `Your brand gradient${mine ? ` ${mine + 1}` : ''}`;

  return (
    <Layout kicker="Desktop editing" title="Content Studio" onBack={back} full fill sidebarClosed>
      <div className="studio">
        <section className="studio-bar">
          <div className="studio-bar-info">
            <span className="studio-lang">{language}</span>
            <span className="studio-bar-title" title={project.name}>{project.name}</span>
            <span className="studio-bar-meta">
              Carousel · {slides.length} slide{slides.length === 1 ? '' : 's'}{template ? ` · ${template.name}` : ''}
            </span>
          </div>
          <div className="studio-bar-actions">
            <button type="button" className="icon-action" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!history.current.past.length} onClick={undo}>
              <UndoIcon width={16} height={16} strokeWidth={2} />
            </button>
            <button type="button" className="icon-action" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!history.current.future.length} onClick={redo}>
              <RedoIcon width={16} height={16} strokeWidth={2} />
            </button>
            <span className={`save-pill ${status[0]}`} role="status">{status[1]}</span>
            <button className="btn btn-secondary btn-sm" title={exportBlocked || 'PNG set, one file per slide'} disabled={Boolean(exportBlocked) || busy !== null} onClick={() => runExport('png')}>
              {busy === 'png' ? 'Exporting…' : 'Export'}
            </button>
            <button className="btn btn-primary btn-sm" onClick={back}>Back to project</button>
          </div>
        </section>

        {approved && (
          <div className="banner banner-warn">This content is approved. Edits save automatically and send it back to review before it can be exported again.</div>
        )}

        <div className="studio-grid">
          <div className="studio-col">
            <Collapsible title="Slides" meta={`${slides.length} · ${onClosing ? 'closing slide' : `editing ${index + 1}`}`}>
              <div className="slide-list">
                {slides.map((s, i) => (
                  <button key={i} type="button" className={`slide-item ${i === index && !onClosing ? 'on' : ''}`} onClick={() => { setActive(i); setEditing(false); }}>
                    <b>{i + 1}</b><span>{s.heading || 'Untitled slide'}</span>
                  </button>
                ))}
                {/* New slides go in before the closing slide, which always ends the carousel. */}
                {!layout && (
                  <button type="button" className="add-slide" disabled={slides.length >= MAX_SLIDES} onClick={addSlide}>
                    + Add slide
                  </button>
                )}
                {showClosing && (
                  <button type="button" className={`slide-item ${onClosing ? 'on' : ''}`} onClick={() => { setActive(slides.length); setEditing(false); }}>
                    <b>+</b><span>Closing slide</span>
                  </button>
                )}
              </div>
            </Collapsible>

            <section className="studio-panel">
              <div className="panel-head">
                <span className="kicker">AI caption</span>
                <button className="btn btn-tinted btn-xs" disabled={busy !== null} onClick={regenerateCaption}>
                  {busy === 'caption' ? 'Writing…' : 'Regenerate'}
                </button>
              </div>
              <textarea className="studio-textarea" aria-label="Caption" value={content.caption} onChange={(e) => setContent({ caption: e.target.value })} />
              <p className="studio-note">Editable. Saved automatically and used on export.</p>

              <div className="panel-head" style={{ marginTop: 12 }}>
                <span className="sub-kicker" style={{ margin: 0 }}>Include sources</span>
                <button type="button" role="switch" aria-checked={sourceOn} aria-label="Include sources in the caption"
                  className={`switch ${sourceOn ? 'on' : ''}`} disabled={!ws.source_line}
                  onClick={() => setContent({ caption: withSource(content.caption, ws.source_line, !sourceOn) })} />
              </div>
              <p className="studio-note" style={{ marginTop: 0 }}>
                {ws.source_line ? (sourceOn ? `Adds "${ws.source_line}" to the caption.` : 'Off: the caption does not name the news source.')
                  : 'This topic did not come from a news article, so there is no source to add.'}
              </p>

              <span className="sub-kicker">Search keywords</span>
              {keywords.length > 0 && (
                <div className="kw-row">
                  {keywords.map((k) => (
                    <span key={k} className="kw-chip">
                      {k}
                      <button type="button" aria-label={`Remove keyword ${k}`} onClick={() => setKeywords(keywords.filter((x) => x !== k))}>×</button>
                    </span>
                  ))}
                </div>
              )}
              <form className="row gap-8" style={{ marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); addKeyword(keywordDraft); }}>
                <input className="studio-input grow" aria-label="Add a keyword" placeholder="e.g. Cardiologist in Pune" value={keywordDraft}
                  maxLength={60} onChange={(e) => { setKeywordDraft(e.target.value); setKeywordError(''); }} />
                <button type="submit" className="btn btn-secondary btn-xs" disabled={!keywordDraft.trim() || keywords.length >= MAX_KEYWORDS}>Add</button>
              </form>
              {keywordError && <p className="studio-note kw-error" role="alert">{keywordError}</p>}
              {suggestions.length > 0 && keywords.length < MAX_KEYWORDS && (
                <div className="kw-row" style={{ marginTop: 8 }}>
                  {suggestions.map((k) => (
                    <button key={k} type="button" className="kw-suggest" aria-label={`Add keyword ${k}`} onClick={() => addKeyword(k)}>+ {k}</button>
                  ))}
                </div>
              )}
              {keywordsChanged && keywords.length > 0 && (
                <div className="kw-rewrite">
                  <p className="studio-note" style={{ margin: 0 }}>
                    Your keywords are on the caption&apos;s last line. Rewrite the caption to work them into its wording too.
                  </p>
                  <button type="button" className="btn btn-primary btn-xs" disabled={busy !== null} onClick={regenerateCaption}>
                    {busy === 'caption' ? 'Writing…' : 'Rewrite caption with these keywords · 4 credits'}
                  </button>
                </div>
              )}
              <p className="studio-note">
                Always in English, even in a {language === 'English' ? 'Hindi or Marathi' : language} caption, so people searching Instagram for a doctor near them find this post. Regenerate writes the caption around them.
              </p>

              <span className="sub-kicker">Template</span>
              {layout ? (
                <p className="studio-note">{TEMPLATES[layout]?.name}: chosen when the project was created, so the slides are made in its layout.</p>
              ) : (<>
              <select className="studio-select" style={{ width: '100%', height: 36 }} aria-label="Template" value={templateId ?? ''} onChange={(e) => setTemplateId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">No template</option>
                {ws.templates.map((t) => (
                  <option key={t.id} value={t.id} disabled={!t.unlocked}>{t.name}{t.unlocked ? '' : ` (${t.required_tier})`}</option>
                ))}
              </select>
              {template && <p className="studio-note">{template.description}</p>}
              </>)}
            </section>

            <section className="studio-panel">
              <span className="kicker">Language variants</span>
              <div className="row gap-8 wrap">
                {LANGUAGES.map(({ value, label }) => {
                  const v = variant(value);
                  return (
                    <button key={value} type="button" disabled={v.locked || busy === 'variant'}
                      className={`lang-btn ${language === value ? 'on' : ''} ${v.exists ? '' : 'missing'}`}
                      title={v.locked ? 'PRO plan' : v.exists ? `Edit the ${value} version` : `Generate in ${value}`}
                      onClick={() => switchLanguage(value)}>
                      {label}{v.exists || v.locked ? '' : ' +'}
                    </button>
                  );
                })}
              </div>
              <p className="studio-note">
                {busy === 'variant' ? 'Writing…'
                  : ws.variants.some((v) => v.locked) ? 'Hindi and Marathi versions need a PRO plan.'
                    : 'Each language is written natively and keeps its own wording; the design is shared.'}
              </p>
            </section>

            <section className="studio-panel">
              <div className="panel-head">
                <span className="kicker">Closing slide</span>
                <button type="button" role="switch" aria-checked={showClosing} aria-label="Show the closing slide"
                  className={`switch ${showClosing ? 'on' : ''}`}
                  onClick={() => { patchDesign({ closing_slide: !showClosing }); if (onClosing) setActive(slides.length - 1); }} />
              </div>
              <p className="studio-note" style={{ marginTop: 0 }}>
                {showClosing ? 'Ends the carousel with your contact details and a call to action. It isn\'t counted as a slide.' : 'Off: the carousel ends on its last slide.'}
              </p>
              {showClosing && (
                <>
                  <label className="place-label" htmlFor="closing-cta" style={{ marginTop: 10 }}>Call to action</label>
                  <input id="closing-cta" className="studio-input" maxLength={MAX_CLOSING_CTA} placeholder={DEFAULT_CLOSING_CTA}
                    value={design.closing_cta || ''} onChange={(e) => patchDesign({ closing_cta: e.target.value || null })} />
                  <p className="studio-note">
                    Name, specialty, clinic, address, phone and reception details come from your profile.{' '}
                    <Link to="/settings/profile">Edit them in Settings</Link>.
                  </p>
                </>
              )}
            </section>

            <section className="studio-panel">
              <span className="kicker">Export presets</span>
              {[
                ['png', 'PNG set', `One file per slide, ${EXPORT_WIDTH} × ${EXPORT_HEIGHT}`],
                ['instagram', 'Instagram carousel', 'Slides plus the caption, ready to post'],
              ].map(([key, name, sub]) => (
                <div key={key} className="preset-row">
                  <div>
                    <div className="preset-name">{name}</div>
                    <div className="preset-sub">{sub}</div>
                  </div>
                  <button className="btn btn-xs btn-secondary" disabled={Boolean(exportBlocked) || busy !== null} title={exportBlocked || undefined} onClick={() => runExport(key)}>
                    {busy === key ? 'Exporting…' : 'Export'}
                  </button>
                </div>
              ))}
              {exportBlocked && <p className="studio-note">{exportBlocked}</p>}
            </section>
          </div>

          <div className="studio-col centre">
            <section className="studio-panel studio-stage">
              <div className="panel-head">
                <span className="card-title">
                  {onClosing ? 'Closing slide' : <>Slide {index + 1} <span className="slide-count">of {slides.length}</span></>}
                </span>
                <button type="button" className="icon-action" aria-label="View full screen" title="See the carousel full screen and swipe through it"
                  onClick={() => { setEditing(false); setPreview(true); }}>
                  <ExpandIcon width={16} height={16} />
                </button>
                <button type="button" className="icon-action danger" aria-label="Delete slide"
                  title={layout ? `A ${TEMPLATES[layout]?.name} carousel keeps its ${slides.length} slides` : slides.length <= 1 ? 'A carousel needs at least one slide' : 'Delete slide'}
                  disabled={slides.length <= 1 || Boolean(layout) || onClosing} onClick={deleteSlide}>
                  <TrashIcon width={16} height={16} />
                </button>
              </div>
              <div className="canvas-stage">
                <button type="button" className="stage-arrow prev" aria-label="Previous slide" disabled={trackIndex === 0} onClick={() => go(trackIndex - 1)}>
                  <ChevronLeftIcon width={18} height={18} strokeWidth={2.2} />
                </button>
                <button type="button" className="stage-arrow next" aria-label="Next slide" disabled={trackIndex >= total - 1} onClick={() => go(trackIndex + 1)}>
                  <ChevronRightIcon width={18} height={18} strokeWidth={2.2} />
                </button>
                <CarouselTrack count={total} index={trackIndex} onIndex={go} label="Slides"
                  swipeIgnore={layout ? '.tpl-edit, .tpl-pic-btn, .el-toolbar, .el-box' : editing ? '.slide-canvas' : '.slide-text, .el-toolbar, .el-box'}
                  renderSlide={(i, current) => (i >= slides.length ? closingSlide : layout ? templateSlide(i, current) : current ? (
                    <SlideCanvas
                      slide={slide}
                      index={index}
                      count={slides.length}
                      design={design}
                      kit={kit}
                      brand={brand}
                      backgroundUrl={slidePhoto ? backgroundUrls[slidePhoto.image_id] : null}
                      editing={editing}
                      onText={setSlide}
                      onLayout={(layout) => setSlide({ layout })}
                      onEdit={() => setEditing(true)}
                      {...elementProps(index)}
                    />
                  ) : viewSlide(i))} />
              </div>
              {onClosing ? (
                <p className="studio-note studio-stage-note">
                  The closing slide follows the carousel&apos;s colours. Turn it off or change its call to action in the Closing slide panel.
                </p>
              ) : layout ? (
                <>
                <p className="studio-note studio-stage-note">
                  {TEMPLATES[layout]?.name} template. Click any text to change it, and click {pictureAspect(layout, index) ? 'the picture' : 'a slide\'s picture'} to regenerate or replace it. Click a design element to move, resize, recolour or hide it. Swipe or use the arrows to move between slides.
                </p>
                <HiddenElements elements={slide.elements} onRestore={(elId, el) => setElement(index, elId, el)} />
                </>
              ) : (<>
              <div className="canvas-toolbar">
                <span className="kicker">Text</span>
                <select className="studio-select" aria-label="Typeface" value={design.font_family} onChange={(e) => patchDesign({ font_family: e.target.value })}>
                  {FONT_GROUPS.map(({ category, fonts }) => (
                    <optgroup key={category} label={category}>
                      {fonts.map((f) => <option key={f}>{f}</option>)}
                    </optgroup>
                  ))}
                </select>
                <button type="button" className="size-step" aria-label="Random typeface" title="Try a random typeface"
                  onClick={() => patchDesign({ font_family: randomFont(design.font_family) })}>
                  <ShuffleIcon width={14} height={14} strokeWidth={2.2} />
                </button>
                <button className="size-step" aria-label="Smaller text" disabled={design.font_size <= 16} onClick={() => patchDesign({ font_size: design.font_size - 1 })}>−</button>
                <span className="size-value">{design.font_size} px</span>
                <button className="size-step" aria-label="Larger text" disabled={design.font_size >= 48} onClick={() => patchDesign({ font_size: design.font_size + 1 })}>+</button>
                <span className="tool-group" role="group" aria-label="Text style">
                  {[['bold', 'Bold', BoldIcon], ['italic', 'Italic', ItalicIcon], ['underline', 'Underline', UnderlineIcon]].map(([key, name, Icon]) => (
                    <button key={key} type="button" className={`tool-toggle ${isOn[key] ? 'on' : ''}`} aria-label={name} title={name}
                      aria-pressed={isOn[key]} onClick={() => toggleStyle(key)}>
                      <Icon width={15} height={15} strokeWidth={2.2} />
                    </button>
                  ))}
                </span>
                <button className={`btn btn-xs ${editing ? 'btn-primary' : 'btn-tinted'}`} onClick={() => setEditing((v) => !v)}>
                  {editing ? 'Done' : 'Edit wording'}
                </button>
                <button className="btn btn-xs btn-secondary" disabled={!slide.layout} title="Put the text box back to its original place and size" onClick={resetPosition}>Reset</button>
              </div>
              <p className="studio-note studio-stage-note">
                Drag the text to move it, pull the handles to resize, double-click to edit. Click the slide number, footer, line or badges to move, resize, recolour or hide them. Swipe the picture to move between slides.
              </p>
              <HiddenElements elements={slide.elements} onRestore={(elId, el) => setElement(index, elId, el)} />
              </>)}
            </section>
          </div>

          <div className="studio-col">
            <section className="studio-panel">
              <span className="kicker">Your colours</span>
              {brandColours.length || pickedGradients.length ? (
                <>
                  {brandColours.length > 0 && (
                    <div className="swatch-row">
                      {brandColours.map((hex) => (
                        <div key={hex}>
                          <button type="button" className={`swatch wide ${solidOn(hex) ? 'on' : ''}`} style={{ background: hex }}
                            title={`Fill every slide with ${hex}`} aria-label={`Your colour ${hex}`} aria-pressed={solidOn(hex)}
                            onClick={() => applyBackground({ kind: 'solid', color: hex })} />
                          <span className="swatch-label">{hex}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {pickedGradients.length > 0 && (
                    <>
                      <span className="sub-kicker">Your gradients</span>
                      <div className="swatch-row">
                        {pickedGradients.map((g, i) => (
                          <button key={`${g.from_color}-${g.to_color}-${g.angle}`} type="button" className={`swatch wide ${same(g, design.background) ? 'on' : ''}`}
                            style={{ background: backgroundCss(g, kit) }} title={`${g.from_color} to ${g.to_color}`}
                            aria-label={`Your gradient ${i + 1}`} aria-pressed={same(g, design.background)} onClick={() => applyBackground(g)} />
                        ))}
                      </div>
                    </>
                  )}
                  <p className="studio-note">
                    Picked when you signed up. Click one to fill every slide with it; background photos and the template&apos;s own background step aside.
                  </p>
                </>
              ) : (
                <p className="studio-note" style={{ marginTop: 0 }}>
                  You haven&apos;t picked brand colours yet. <Link to="/settings/brand">Add them in Settings</Link>.
                </p>
              )}
            </section>

            <Collapsible title="Project details">
              <div className="inspector-row">Background <b>{slidePhoto ? describeSlideBackground(design, slide) : backgroundName}</b></div>
              <div className="inspector-row">Text colour <b>{textIsAuto ? 'Automatic' : design.text_color}</b></div>
              <div className="inspector-row">Project <b>{project.topic}</b></div>
              <div className="inspector-row">Template <b>{template ? template.name : 'None'}</b></div>
              <div className="inspector-row">Type face <b>{design.font_family}{bodyFamily(design.font_family) === design.font_family ? '' : ` · ${bodyFamily(design.font_family)}`}</b></div>
              <div className="inspector-row">Canvas <b>{EXPORT_WIDTH} × {EXPORT_HEIGHT}</b></div>
              <div className="inspector-row">Language <b>{language}</b></div>
            </Collapsible>

            <section className="studio-panel">
              <span className="kicker">Brand kit</span>
              <div className="swatch-row">
                {[['Primary', kit.primary], ['Accent', kit.accent], ['Ink', kit.ink], ['Surface', kit.surface]].map(([name, hex]) => (
                  <div key={name}>
                    <button type="button" className="swatch wide" style={{ background: hex }} title={`Use ${name.toLowerCase()} as the background`}
                      onClick={() => applyBackground({ kind: 'solid', color: hex })} />
                    <span className="swatch-label">{name}</span>
                  </div>
                ))}
              </div>

              <span className="sub-kicker">Background gradient</span>
              <div className="swatch-row">
                <button type="button" title="Your brand gradient" aria-label="Your brand gradient"
                  className={`swatch wide ${same(brandBackground, design.background) ? 'on' : ''}`}
                  style={{ background: backgroundCss(brandBackground, kit) }} onClick={() => applyBackground(brandBackground)} />
                {GRADIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    title={preset.name}
                    className={`swatch wide ${preset.background.kind === 'template' ? 'template' : ''} ${same(preset.background, design.background) ? 'on' : ''}`}
                    style={preset.background.kind === 'template' ? undefined : { background: backgroundCss(preset.background, kit) }}
                    onClick={() => (preset.background.kind === 'template' ? patchDesign({ background: preset.background }) : applyBackground(preset.background))}
                  />
                ))}
              </div>
              <p className="studio-note">{backgroundName}</p>

              <div className="hue-row" style={{ marginTop: 10 }}>
                <div className="hue-wheel" role="slider" aria-label="Gradient hue" aria-valuenow={hue} tabIndex={0} data-hue={`${hue}°`} onClick={pickHue}
                  onKeyDown={(e) => { if (e.key === 'ArrowRight') setHue((h) => (h + 5) % 360); if (e.key === 'ArrowLeft') setHue((h) => (h + 355) % 360); }} />
                <div className="grow">
                  <div className="hue-preview" style={{ background: backgroundCss(gradientFromHue, kit) }} />
                  <button className="btn btn-secondary btn-xs btn-block" style={{ marginTop: 8 }} onClick={() => applyBackground(gradientFromHue)}>
                    Apply this gradient
                  </button>
                  <p className="studio-note">Click the wheel to set the hue.</p>
                </div>
              </div>

              <span className="sub-kicker">Background colour</span>
              <div className="swatch-row">
                {BACKGROUND_COLOURS.map((hex) => (
                  <button key={hex} type="button" title={hex} aria-label={`Background ${hex}`}
                    className={`swatch ${design.background.kind === 'solid' && design.background.color === hex ? 'on' : ''}`}
                    style={{ background: hex }} onClick={() => applyBackground({ kind: 'solid', color: hex })} />
                ))}
              </div>

              <span className="sub-kicker">Text colour</span>
              <div className="swatch-row">
                {TEXT_COLOURS.map((hex) => (
                  <button key={hex} type="button" title={hex} aria-label={`Text ${hex}`}
                    className={`swatch ${design.text_color === hex ? 'on' : ''}`} style={{ background: hex }}
                    onClick={() => patchDesign({ text_color: hex })} />
                ))}
              </div>
              {textColorAdjusted(design, kit, slidePhoto ? slide : { ...slide, background_image: null }) && (
                <p className="studio-note">That colour is too close to this slide&apos;s background, so the text uses a contrasting one here.</p>
              )}
              <div className="row gap-8" style={{ marginTop: 10, justifyContent: 'space-between' }}>
                <p className="studio-note" style={{ margin: 0 }}>Applies to every slide on the canvas and to exports.</p>
                <button className="btn btn-xs btn-secondary" onClick={() => patchDesign({ background: { kind: 'template' }, text_color: 'auto' })}>Reset</button>
              </div>
            </section>

            <section className="studio-panel">
              <div className="panel-head">
                <span className="kicker">Background image</span>
                <button className="btn btn-tinted btn-xs" disabled={busy !== null || ws.background_images.length >= MAX_BACKGROUND_IMAGES}
                  onClick={() => fileInput.current?.click()}>
                  {busy === 'photo' ? 'Uploading…' : 'Upload'}
                </button>
              </div>
              <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Upload background image"
                onChange={(e) => { uploadPhoto(e.target.files[0]); e.target.value = ''; }} />
              <div className="row gap-8 wrap" style={{ marginBottom: 12 }}>
                <button className="btn btn-xs btn-secondary" disabled={busy !== null} onClick={regenerateBackgrounds}
                  title={`New AI backgrounds for all ${slides.length} slides (${BACKGROUND_REGENERATION_CREDITS} credits, 1 image)`}>
                  {busy === 'backgrounds' ? 'Designing…' : 'Regenerate background'}
                </button>
                <button className="btn btn-xs btn-secondary" disabled={busy !== null || (!layout && !slides.some((s) => s.background_image))}
                  title="Take the photos off every slide and use your brand gradient (free)" onClick={useBrandGradient}>
                  {layout ? 'Use brand colours' : 'Use brand gradient'}
                </button>
                {layout && (
                  <button className="btn btn-xs btn-secondary" title="The template as designed (free)"
                    disabled={busy !== null || (design.background.kind === 'template' && !slides.some((s) => s.background_image))} onClick={useTemplateDesign}>
                    Use template design
                  </button>
                )}
              </div>
              {ws.background_images.length > 0 ? (
                <div className="photo-grid">
                  {ws.background_images.map((img) => (
                    <div key={img.id} className={`photo-thumb ${slidePhoto?.image_id === img.id ? 'on' : ''}`}>
                      <button type="button" className="photo-pick" title={`Use behind slide ${index + 1}`}
                        aria-label={`Use ${img.original_filename || 'image'} behind this slide`} onClick={() => setPhoto({ image_id: img.id, span: 1, part: 0 })}>
                        <img src={img.url} alt="" />
                      </button>
                      {img.generated && <span className="photo-ai" title="Made with the carousel">AI</span>}
                      <button type="button" className="photo-remove" title="Remove from project" aria-label={`Remove ${img.original_filename || 'image'}`}
                        disabled={busy !== null} onClick={() => removePhoto(img)}>×</button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="studio-note" style={{ marginTop: 0 }}>
                  Upload a topic photo to place behind a slide. PNG, JPEG or WEBP up to 5MB.
                </p>
              )}
              {slidePhoto ? (
                <>
                  <span className="sub-kicker">Readability tint</span>
                  <div className="row gap-8">
                    {[['dark', 'Dark'], ['light', 'Light']].map(([tone, name]) => (
                      <button key={tone} type="button" className={`place-btn ${(slidePhoto.tone || 'dark') === tone ? 'on' : ''}`}
                        onClick={() => setPhoto({ tone })}>{name}</button>
                    ))}
                    <input className="grow" type="range" min={0} max={80} step={5} aria-label="Tint strength" value={slidePhoto.overlay ?? 40}
                      onChange={(e) => setPhoto({ overlay: Number(e.target.value) })} />
                    <span className="size-value">{slidePhoto.overlay ?? 40}%</span>
                  </div>
                  <div className="row gap-8 wrap" style={{ marginTop: 10 }}>
                    <button className="btn btn-xs btn-secondary" onClick={photoAcrossSlides}>Spread across all slides</button>
                    <button className="btn btn-xs btn-secondary" onClick={() => setPhoto(null)}>Remove from slide</button>
                  </div>
                  <p className="studio-note">
                    {photoStrip(slidePhoto).span > 1
                      ? `Part ${photoStrip(slidePhoto).part + 1} of one picture laid across ${photoStrip(slidePhoto).span} slides. Picking an image here puts it behind this slide only.`
                      : `Slide ${index + 1} only. The photo covers the shared background and is cropped to fill the slide.`}
                  </p>
                </>
              ) : ws.background_images.length > 0 && (
                <p className="studio-note">Pick an image to place it behind slide {index + 1}.</p>
              )}
            </section>

            <section className="studio-panel">
              <div className="panel-head">
                <span className="kicker">Photo &amp; logo placement</span>
              </div>
              <div className="row gap-8" style={{ marginTop: 10, alignItems: 'center' }}>
                <span className="place-label grow" style={{ margin: 0 }}>Doctor name on slides</span>
                <button type="button" role="switch" aria-checked={design.doctor_name !== false} aria-label="Show the doctor name on the slides"
                  className={`switch ${design.doctor_name !== false ? 'on' : ''}`}
                  onClick={() => patchDesign({ doctor_name: design.doctor_name === false })} />
              </div>
              <Placement label="Doctor photo" value={design.photo_position} other={design.logo_position} otherName="Logo"
                onPick={(photo_position) => patchDesign({ photo_position })} />
              <Placement label="Clinic logo" value={design.logo_position} other={design.photo_position} otherName="Photo"
                onPick={(logo_position) => patchDesign({ logo_position })} />
              <p className="studio-note">Positions apply to every slide on the canvas and to exports.</p>
            </section>

          </div>
        </div>
      </div>

      {preview && <CarouselFullscreen count={total} startIndex={trackIndex} renderSlide={viewSlide} onClose={() => setPreview(false)} />}
      {pictureMenu !== null && (
        <Dialog onClose={() => setPictureMenu(null)} label="Slide picture">
          <span className="kicker kicker-brand">Slide {pictureMenu + 1}</span>
          <h3 className="dialog-title mt-4">This slide's picture</h3>
          <p className="body mt-8">Only this picture changes; the words, the other slides and the background stay as they are.</p>
          <button className="btn btn-primary btn-block btn-md mt-16" disabled={busy !== null} onClick={() => regeneratePicture(pictureMenu)}>
            Regenerate image · {PICTURE_REGENERATION_CREDITS} credit
          </button>
          <button className="btn btn-secondary btn-block btn-md mt-8" disabled={busy !== null || ws.background_images.length >= MAX_BACKGROUND_IMAGES}
            onClick={() => pictureInput.current?.click()}>
            Upload a picture
          </button>
          {slides[pictureMenu]?.template?.image && (
            <button className="btn btn-ghost btn-block" onClick={() => { setContent(setPicture(pictureMenu, null)); setPictureMenu(null); }}>
              Remove picture
            </button>
          )}
          <input ref={pictureInput} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Upload slide picture"
            onChange={(e) => { uploadPicture(pictureMenu, e.target.files[0]); e.target.value = ''; }} />
        </Dialog>
      )}
      {busy === 'picture' && <Loader overlay label="Making the picture…" sub="Only this slide's picture changes. This can take a few seconds." />}
      {busy === 'backgrounds' && <Loader overlay label="Designing new backgrounds…" sub="Your words stay as they are. This can take up to a minute." />}
      {busy === 'variant' && <Loader overlay label={`Writing your carousel in ${variantTarget}…`} sub="Keeping the design, writing the words natively in this language. This can take a few seconds." />}
      {busy === 'caption' && <Loader overlay label="Writing a new caption…" />}
      {busy === 'photo' && <Loader overlay label="Updating background images…" />}

      {confirmVariant && (
        <Dialog onClose={() => setConfirmVariant(null)} label="Generate a language version">
          <span className="kicker kicker-brand">{LANGUAGE_LABEL[confirmVariant]}</span>
          <h3 className="dialog-title">Generate in {confirmVariant}?</h3>
          <p className="body mt-8">
            DoCore writes the slides and caption natively in {confirmVariant}, on the same topic and with the same
            design, layout and images as the {project.language} version. It uses 4 AI credits.
          </p>
          <button className="btn btn-primary btn-block btn-md mt-16" onClick={() => createVariant(confirmVariant)}>
            Generate in {confirmVariant}
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => setConfirmVariant(null)}>Cancel</button>
        </Dialog>
      )}
    </Layout>
  );
}
