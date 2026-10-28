import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from './Layout';
import Dialog from './Dialog';
import Loader from './Loader';
import { useToast } from '../context/ToastContext';
import { studioApi } from '../api';
import { errorMessage } from '../api/client';
import { LANGUAGES } from '../lib/format';
import {
  BACKGROUND_COLOURS, CORNERS, DEFAULT_BACKGROUND_IMAGE, DEFAULT_LAYOUT, DESIGN_WIDTH, EXPORT_HEIGHT, EXPORT_WIDTH, FONT_GROUPS,
  GRADIENT_PRESETS, MIN_BOX_WIDTH, SCALE_RANGE, TEXT_COLOURS, backgroundCss, brandGradient, brandKit, continuity, cornerOrigin, describeBackground,
  describeSlideBackground, hslToHex, hueFromPointer, initialsOf, metrics, overlayColor, photoStrip, scrimColor, slideTextColor, textBox,
  textColorAdjusted, textWeights,
} from '../lib/studioDesign';
import { bodyFamily, fontStack, loadFontCss, randomFont } from '../lib/studioFonts';
import {
  BoldIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ExpandIcon, ItalicIcon, ShuffleIcon, TrashIcon, UnderlineIcon,
} from './Icons';
import { CarouselFullscreen, CarouselTrack } from './CarouselViewer';
import TemplateSlide from './templates/TemplateSlide';
import { TEMPLATES, pictureAspect } from '../lib/carouselTemplates';
import { download, exportCarousel } from '../lib/slideExport';
import '../styles/studio.css';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const LANGUAGE_LABEL = Object.fromEntries(LANGUAGES.map((l) => [l.value, l.label]));
const MAX_SLIDES = 10;
const MAX_BACKGROUND_IMAGES = 12;
const MAX_BACKGROUND_BYTES = 5 * 1024 * 1024;
const PICTURE_REGENERATION_CREDITS = 1; // the backend's PICTURE_REGENERATION_CREDITS
const BACKGROUND_REGENERATION_CREDITS = 2; // the backend's BACKGROUND_REGENERATION_CREDITS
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

export function SlideCanvas({ slide, index, count = 1, design, kit, brand, backgroundUrl, editing = false, readOnly = false, kicker = true, onText, onLayout, onEdit }) {
  const frame = useRef(null);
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
    <div ref={frame} className={`slide-canvas ${readOnly ? 'readonly' : ''}`}
      style={{ ...backgroundStyle, color }} aria-label={`Slide ${index + 1} canvas`}>
      {photo && (
        <>
          <img className="slide-photo" src={backgroundUrl} alt="" draggable={false}
            style={{ width: `${strip.span * 100}%`, left: `${-strip.part * 100}%` }} />
          <span className="slide-photo-tint" style={{ background: overlayColor(photo) }} />
        </>
      )}
      {count > 1 && (
        <svg className="slide-flow" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
          {c.rings.map((r) => (
            <circle key={r.cx} cx={r.cx} cy={r.cy} r={r.r} fill="none" stroke={kit.accent} strokeOpacity={0.55} strokeWidth={c.line * 1.6} />
          ))}
          <line x1={c.threadFrom} x2={c.threadTo} y1={c.threadY} y2={c.threadY} stroke={color} strokeOpacity={0.45} strokeWidth={c.line} />
          <circle cx={c.station} cy={c.threadY} r={c.line * 2.4} fill={kit.accent} />
          {c.stop !== null && <circle cx={c.stop} cy={c.threadY} r={c.line * 3.2} fill={color} />}
          {c.arrow && (
            <path d={`M ${width - m.pad * 1.1} ${c.threadY - m.pad * 0.4} L ${width - m.pad * 0.6} ${c.threadY} L ${width - m.pad * 1.1} ${c.threadY + m.pad * 0.4}`}
              fill="none" stroke={color} strokeOpacity={0.8} strokeWidth={c.line * 1.4} strokeLinecap="round" strokeLinejoin="round" />
          )}
        </svg>
      )}
      {kickerCorner && (
        <span
          className="slide-kicker"
          style={{ fontSize: m.kicker, top: m.pad + m.kicker * 0.4, ...(kickerCorner === 'tl' ? { left: m.pad } : { right: m.pad }) }}
        >
          {count > 1 ? `${index + 1} / ${count}` : `SLIDE ${index + 1}`}
        </span>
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

      <span className="slide-footer" style={{ left: footerLeft, fontSize: m.footer, bottom: m.pad + m.photo / 2 - m.footer * 0.6 }}>{brand.footer}</span>

      {design.logo_position !== 'hidden' && (
        <span className="slide-badge logo" style={{ ...badge(design.logo_position, m.logo), borderRadius: m.logo * 0.22, fontSize: m.logo * 0.32 }}>
          {brand.logoUrl && !broken.logo ? <img src={brand.logoUrl} alt="" onError={() => setBroken((b) => ({ ...b, logo: true }))} /> : brand.clinicInitials}
        </span>
      )}
      {design.photo_position !== 'hidden' && (
        <span className="slide-badge photo" style={{ ...badge(design.photo_position, m.photo), borderWidth: m.ring, fontSize: m.photo * 0.32 }}>
          {brand.photoUrl && !broken.photo ? <img src={brand.photoUrl} alt="" onError={() => setBroken((b) => ({ ...b, photo: true }))} /> : brand.doctorInitials}
        </span>
      )}
    </div>
  );
}

// Keeps the doctor's raw typing (spaces included) and reports the parsed list; picks up
// outside changes (regenerate, discard, language switch) when they differ from it.
function HashtagInput({ value, onChange }) {
  const parse = (text) => text.split(/[\s,]+/).filter(Boolean);
  const [text, setText] = useState(value.join(' '));
  useEffect(() => {
    setText((current) => (same(parse(current), value) ? current : value.join(' ')));
  }, [value]);
  return (
    <input
      className="studio-input"
      style={{ marginTop: 8 }}
      aria-label="Hashtags"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(parse(e.target.value));
      }}
      placeholder="#hashtags"
    />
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
    footer: [doctor.name, doctor.specialization].filter(Boolean).join(' · '),
    clinicInitials: initialsOf(doctor.clinic_name || doctor.name),
    doctorInitials: initialsOf(doctor.name),
    logoUrl: doctor.logo_url,
    photoUrl: doctor.photo_url,
    // For designed templates, which show the doctor's name and specialty on their own.
    name: doctor.name || '',
    role: doctor.specialization || '',
  };
}

export default function ContentStudio() {
  const { id } = useParams();
  const navigate = useNavigate();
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
  const fileInput = useRef(null);

  // Adopt a workspace from the server as the new saved state.
  const adopt = useCallback((next, keep = {}) => {
    setWs(next);
    setDrafts((current) => ({ ...next.content, ...keep.drafts, ...(keep.mergeCaption ? { [keep.mergeCaption]: { ...current[keep.mergeCaption], caption: next.content[keep.mergeCaption].caption, hashtags: next.content[keep.mergeCaption].hashtags } } : {}) }));
    if (!keep.design) setDesign(next.design);
    if (!keep.template) setTemplateId(next.project.template_id ?? null);
  }, []);

  useEffect(() => {
    studioApi.workspace(id)
      .then((next) => {
        adopt(next);
        setLanguage(next.project.language);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id, adopt]);

  const content = language ? drafts[language] : null;
  const saved = ws && language ? ws.content[language] : null;
  const dirty = Boolean(ws && (
    (content && !same(content, saved)) || !same(design, ws.design) || (templateId ?? null) !== (ws.project.template_id ?? null)
  ));

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const kit = useMemo(() => (ws ? brandKit(ws.settings) : null), [ws]);
  const brand = useMemo(() => (ws ? brandLockup(ws.doctor) : null), [ws]);

  const back = () => {
    if (dirty && !window.confirm('You have unsaved changes in the studio. Leave without saving?')) return;
    navigate(`/projects/${id}`);
  };

  if (!ws || !language) {
    return (
      <Layout kicker="Desktop editing" title="Content Studio" onBack={() => navigate(`/projects/${id}`)}>
        {error ? <div className="banner banner-error">{error}</div> : <Loader label="Opening the studio…" />}
      </Layout>
    );
  }

  const { project } = ws;
  if (!content) {
    return (
      <Layout kicker="Desktop editing" title="Content Studio" onBack={back}>
        <div className="banner">Approve the strategy on the project page to generate the carousel, then design it here.</div>
        <button className="btn btn-primary" onClick={() => navigate(`/projects/${id}`)}>Go to project</button>
      </Layout>
    );
  }

  const slides = content.slides;
  const index = Math.min(active, slides.length - 1);
  const slide = slides[index];
  const template = ws.templates.find((t) => t.id === templateId);
  const approved = ['Approved', 'Exported'].includes(project.status);
  const variant = (lang) => ws.variants.find((v) => v.language === lang);

  const setContent = (patch) => setDrafts((d) => ({ ...d, [language]: { ...d[language], ...patch } }));
  const setSlide = (patch) => setContent({ slides: slides.map((s, i) => (i === index ? { ...s, ...patch } : s)) });
  const patchDesign = (patch) => setDesign((d) => ({ ...d, ...patch }));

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
    setActive(clamp(i, 0, slides.length - 1));
    setEditing(false);
  };
  const isOn = { bold: false, italic: false, underline: false, ...slide.text_style };
  // Back to null once all three are off, as the server stores "regular".
  const toggleStyle = (key) => {
    const next = { bold: isOn.bold, italic: isOn.italic, underline: isOn.underline, [key]: !isOn[key] };
    setSlide({ text_style: next.bold || next.italic || next.underline ? next : null });
  };

  const save = async () => {
    setBusy('save');
    try {
      await studioApi.save(project.id, {
        language, slides: content.slides, caption: content.caption, hashtags: content.hashtags, design, template_id: templateId,
      });
      toast(approved ? 'Saved to project. The content is back in review.' : 'Saved to project.');
      // Saved, so nothing is left to warn about: go straight back to the project.
      navigate(`/projects/${id}`, { state: { studioLanguage: language } });
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(null);
    }
  };

  const discard = () => {
    setDrafts(ws.content);
    setDesign(ws.design);
    setTemplateId(ws.project.template_id ?? null);
    setEditing(false);
  };

  // Regenerating replaces only the caption; other unsaved edits on this language stay.
  const regenerateCaption = async () => {
    setBusy('caption');
    try {
      const next = await studioApi.regenerateCaption(project.id, language);
      adopt(next, { design: true, template: true, mergeCaption: language, drafts: Object.fromEntries(Object.entries(drafts).filter(([l]) => l !== language)) });
      toast('New caption generated (4 AI credits).');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const switchLanguage = (lang) => {
    if (lang === language) return;
    if (dirty) {
      toast.error('Save or discard your changes before switching language.');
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
    setBusy('variant');
    try {
      const next = await studioApi.createVariant(project.id, lang);
      adopt(next);
      setLanguage(lang);
      setActive(0);
      toast(`${lang} version created (4 AI credits). Review the wording before saving.`);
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
      onPicture={(k) => setPictureMenu(k)} />
  );
  // Every other slide of the strip, as it will export (only the one in view is editable).
  const viewSlide = (i) => (layout ? templateSlide(i, false) : (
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
      toast(`Added behind slide ${index + 1}. Save to project to keep it.`);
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
      toast('New backgrounds are on the canvas. Save to project to keep them.');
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
      toast(`New picture on slide ${i + 1}. Save to project to keep it.`);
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
      toast(`Picture added to slide ${i + 1}. Save to project to keep it.`);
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
    toast('Back to the template design. Save to project to keep it.');
  };

  // No photos: every slide of this language on the doctor's brand gradient (free).
  const brandBackground = brandGradient(ws.settings?.brand_preferences);
  const useBrandGradient = () => {
    setContent({ slides: slides.map((s) => ({ ...s, background_image: null })) });
    patchDesign({ background: brandBackground });
    toast('Slides now use your brand gradient. Save to project to keep it.');
  };

  const runExport = async (preset) => {
    setBusy(preset);
    try {
      const zip = await exportCarousel({
        slides, design, kit, brand, backgroundUrls, caption: content.caption, hashtags: content.hashtags, templateLayout: layout,
        includeCaption: preset === 'instagram', fileStem: `${slug(project.name)}-${language.toLowerCase()}`,
      });
      download(zip, `${slug(project.name)}-${language.toLowerCase()}-${preset === 'instagram' ? 'instagram' : 'png-set'}.zip`);
      toast(`Exported ${slides.length} slide${slides.length === 1 ? '' : 's'}${preset === 'instagram' ? ' with caption' : ''}.`);
    } catch (e) {
      toast.error(`Export failed: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };
  const exportBlocked = !approved ? 'Approve the content on the project page to export.' : dirty ? 'Save your changes before exporting.' : null;

  const status = busy === 'save' ? ['saving', 'Saving…'] : dirty ? ['dirty', 'Unsaved changes'] : ['saved', 'All changes saved'];
  const textIsAuto = design.text_color === 'auto';
  const gradientFromHue = { kind: 'gradient', from_color: kit.primary, to_color: hslToHex(hue), angle: 160 };

  const pickHue = (e) => setHue(hueFromPointer(e));
  const brandColours = ws.settings?.brand_preferences?.brand_colors || [];
  // Every gradient the doctor picked (several at sign-up), besides the main one above.
  const brandGradients = (ws.settings?.brand_preferences?.brand_gradients || [])
    .map((g) => ({ kind: 'gradient', from_color: g.from_color, to_color: g.to_color, angle: g.angle ?? 160 }))
    .filter((g) => !same(g, brandBackground));
  // The background in words, naming the doctor's own gradients as theirs.
  const mine = [brandBackground, ...brandGradients].findIndex((g) => same(g, design.background));
  const backgroundName = mine < 0 ? describeBackground(design.background) : `Your brand gradient${mine ? ` ${mine + 1}` : ''}`;

  return (
    <Layout kicker="Desktop editing" title="Content Studio" onBack={back} full fill>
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
            <span className={`save-pill ${status[0]}`}>{status[1]}</span>
            {dirty && <button className="btn btn-ghost btn-sm" onClick={discard}>Discard</button>}
            <button className="btn btn-secondary btn-sm" title={exportBlocked || 'PNG set, one file per slide'} disabled={Boolean(exportBlocked) || busy !== null} onClick={() => runExport('png')}>
              {busy === 'png' ? 'Exporting…' : 'Export'}
            </button>
            <button className="btn btn-primary btn-sm" disabled={!dirty || busy !== null} onClick={save}>
              {busy === 'save' ? 'Saving…' : 'Save to project'}
            </button>
          </div>
        </section>

        {approved && dirty && (
          <div className="banner banner-warn">This content is approved. Saving sends it back to review before it can be exported again.</div>
        )}

        <div className="studio-grid">
          <div className="studio-col">
            <Collapsible title="Slides" meta={`${slides.length} · editing ${index + 1}`}>
              <div className="slide-list">
                {slides.map((s, i) => (
                  <button key={i} type="button" className={`slide-item ${i === index ? 'on' : ''}`} onClick={() => { setActive(i); setEditing(false); }}>
                    <b>{i + 1}</b><span>{s.heading || 'Untitled slide'}</span>
                  </button>
                ))}
                {!layout && (
                  <button type="button" className="add-slide" disabled={slides.length >= MAX_SLIDES} onClick={addSlide}>
                    + Add slide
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
              <HashtagInput value={content.hashtags} onChange={(hashtags) => setContent({ hashtags })} />
              <p className="studio-note">Editable. Saved with the project and used on export.</p>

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
                      title={v.locked ? 'PRO plan' : v.exists ? `Edit the ${value} version` : `Create a ${value} version`}
                      onClick={() => switchLanguage(value)}>
                      {label}{v.exists || v.locked ? '' : ' +'}
                    </button>
                  );
                })}
              </div>
              <p className="studio-note">
                {busy === 'variant' ? 'Translating…'
                  : ws.variants.some((v) => v.locked) ? 'Hindi and Marathi versions need a PRO plan.'
                    : 'Each language keeps its own wording; the design is shared.'}
              </p>
              {language !== project.language && (
                <button className="link-btn" style={{ marginTop: 4 }} disabled={busy !== null} onClick={() => (dirty ? toast.error('Save or discard your changes first.') : setConfirmVariant(language))}>
                  Re-translate from {project.language}
                </button>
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
                <span className="card-title">Slide {index + 1} <span className="slide-count">of {slides.length}</span></span>
                <button type="button" className="icon-action" aria-label="View full screen" title="See the carousel full screen and swipe through it"
                  onClick={() => { setEditing(false); setPreview(true); }}>
                  <ExpandIcon width={16} height={16} />
                </button>
                <button type="button" className="icon-action danger" aria-label="Delete slide"
                  title={layout ? `A ${TEMPLATES[layout]?.name} carousel keeps its ${slides.length} slides` : slides.length <= 1 ? 'A carousel needs at least one slide' : 'Delete slide'}
                  disabled={slides.length <= 1 || Boolean(layout)} onClick={deleteSlide}>
                  <TrashIcon width={16} height={16} />
                </button>
              </div>
              <div className="canvas-stage">
                <button type="button" className="stage-arrow prev" aria-label="Previous slide" disabled={index === 0} onClick={() => go(index - 1)}>
                  <ChevronLeftIcon width={18} height={18} strokeWidth={2.2} />
                </button>
                <button type="button" className="stage-arrow next" aria-label="Next slide" disabled={index >= slides.length - 1} onClick={() => go(index + 1)}>
                  <ChevronRightIcon width={18} height={18} strokeWidth={2.2} />
                </button>
                <CarouselTrack count={slides.length} index={index} onIndex={go} label="Slides"
                  swipeIgnore={layout ? '.tpl-edit, .tpl-pic-btn' : editing ? '.slide-canvas' : '.slide-text'}
                  renderSlide={(i, current) => (layout ? templateSlide(i, current) : current ? (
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
                    />
                  ) : viewSlide(i))} />
              </div>
              {layout ? (
                <p className="studio-note studio-stage-note">
                  {TEMPLATES[layout]?.name} template. Click any text to change it, and click {pictureAspect(layout, index) ? 'the picture' : 'a slide\'s picture'} to regenerate or replace it. Swipe or use the arrows to move between slides.
                </p>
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
                Drag the text to move it, pull the handles to resize, double-click to edit. Swipe the picture to move between slides.
              </p>
              </>)}
            </section>
          </div>

          <div className="studio-col">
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
                      onClick={() => patchDesign({ background: { kind: 'solid', color: hex } })} />
                    <span className="swatch-label">{name}</span>
                  </div>
                ))}
              </div>
              {brandColours.length > 0 && (
                <>
                  <span className="sub-kicker">Your brand colours</span>
                  <div className="swatch-row">
                    {brandColours.map((hex) => (
                      <button key={hex} type="button" title={hex} aria-label={`Brand colour ${hex}`}
                        className={`swatch ${design.background.kind === 'solid' && design.background.color === hex ? 'on' : ''}`}
                        style={{ background: hex }} onClick={() => patchDesign({ background: { kind: 'solid', color: hex } })} />
                    ))}
                  </div>
                </>
              )}

              <span className="sub-kicker">Background gradient</span>
              <div className="swatch-row">
                <button type="button" title="Your brand gradient" aria-label="Your brand gradient"
                  className={`swatch wide ${same(brandBackground, design.background) ? 'on' : ''}`}
                  style={{ background: backgroundCss(brandBackground, kit) }} onClick={() => patchDesign({ background: brandBackground })} />
                {brandGradients.map((g, i) => (
                  <button key={`${g.from_color}-${g.to_color}-${g.angle}`} type="button" title={`Your brand gradient ${i + 2}`}
                    aria-label={`Your brand gradient ${i + 2}`} className={`swatch wide ${same(g, design.background) ? 'on' : ''}`}
                    style={{ background: backgroundCss(g, kit) }} onClick={() => patchDesign({ background: g })} />
                ))}
                {GRADIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    title={preset.name}
                    className={`swatch wide ${preset.background.kind === 'template' ? 'template' : ''} ${same(preset.background, design.background) ? 'on' : ''}`}
                    style={preset.background.kind === 'template' ? undefined : { background: backgroundCss(preset.background, kit) }}
                    onClick={() => patchDesign({ background: preset.background })}
                  />
                ))}
              </div>
              <p className="studio-note">{backgroundName}</p>

              <div className="hue-row" style={{ marginTop: 10 }}>
                <div className="hue-wheel" role="slider" aria-label="Gradient hue" aria-valuenow={hue} tabIndex={0} data-hue={`${hue}°`} onClick={pickHue}
                  onKeyDown={(e) => { if (e.key === 'ArrowRight') setHue((h) => (h + 5) % 360); if (e.key === 'ArrowLeft') setHue((h) => (h + 355) % 360); }} />
                <div className="grow">
                  <div className="hue-preview" style={{ background: backgroundCss(gradientFromHue, kit) }} />
                  <button className="btn btn-secondary btn-xs btn-block" style={{ marginTop: 8 }} onClick={() => patchDesign({ background: gradientFromHue })}>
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
                    style={{ background: hex }} onClick={() => patchDesign({ background: { kind: 'solid', color: hex } })} />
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
              <span className="kicker">Photo &amp; logo placement</span>
              <Placement label="Doctor photo" value={design.photo_position} other={design.logo_position} otherName="Logo"
                onPick={(photo_position) => patchDesign({ photo_position })} />
              <Placement label="Clinic logo" value={design.logo_position} other={design.photo_position} otherName="Photo"
                onPick={(logo_position) => patchDesign({ logo_position })} />
              <p className="studio-note">Positions apply to every slide on the canvas and to exports.</p>
            </section>

          </div>
        </div>
      </div>

      {busy === 'save' && <Loader overlay label="Saving to your project…" />}
      {preview && <CarouselFullscreen count={slides.length} startIndex={index} renderSlide={viewSlide} onClose={() => setPreview(false)} />}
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
      {busy === 'variant' && <Loader overlay label="Translating your carousel…" sub="Keeping the design, rewriting the words. This can take a few seconds." />}
      {busy === 'caption' && <Loader overlay label="Writing a new caption…" />}
      {busy === 'photo' && <Loader overlay label="Updating background images…" />}

      {confirmVariant && (
        <Dialog onClose={() => setConfirmVariant(null)} label="Create language version">
          <span className="kicker kicker-brand">{LANGUAGE_LABEL[confirmVariant]}</span>
          <h3 className="dialog-title">
            {variant(confirmVariant).exists ? `Re-translate the ${confirmVariant} version?` : `Create a ${confirmVariant} version?`}
          </h3>
          <p className="body mt-8">
            DoCore translates the {project.language} slides and caption into {confirmVariant}, keeping the design and
            images. It uses 4 AI credits.
            {variant(confirmVariant).exists ? ` This replaces any edits made to the ${confirmVariant} version.` : ''}
          </p>
          <button className="btn btn-primary btn-block btn-md mt-16" onClick={() => createVariant(confirmVariant)}>
            {variant(confirmVariant).exists ? 'Re-translate' : 'Create version'}
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => setConfirmVariant(null)}>Cancel</button>
        </Dialog>
      )}
    </Layout>
  );
}
