import { Children, cloneElement, createContext, useContext, useLayoutEffect, useRef } from 'react';
import { TEMPLATE_HEIGHT, TEMPLATE_WIDTH, getField } from '../../lib/carouselTemplates';

// What every piece of a template slide reads: its fields, the template's sample (the faded
// hint in an empty field), how to edit (null = read-only), the slide's place in the
// carousel, the doctor's brand and the slide's picture.
export const TemplateContext = createContext(null);
export const useTemplate = () => useContext(TemplateContext);

const stop = (e) => e.stopPropagation();

// --- Movable design elements ----------------------------------------------------------------
// Every design piece of a slide (kicker, footer, badges, lines, shapes, pictures, text blocks)
// has a stable id, and the slide's `elements` move, scale, recolour, hide or re-word it:
// {dx, dy} in percent of the canvas, `scale`, `hidden`, `color` (#RRGGBB), `text`, and for a
// text on a template slide its typeface (`font`) and size in canvas px (`size`). The same
// overrides are drawn in the studio, on the project page and in every export.
// `size` is the canvas in the px the slide is drawn in (540x675 for a template slide).
export const ElementsContext = createContext({ elements: {}, size: { w: TEMPLATE_WIDTH, h: TEMPLATE_HEIGHT }, grab: null, selected: null });
export const useElements = () => useContext(ElementsContext);

export const isMoved = (el) => Boolean(el && (el.dx || el.dy || (el.scale ?? 1) !== 1));
// True when an override changes nothing, so the slide can drop its key.
export const isPlainElement = (el) => !el || (!isMoved(el) && !el.hidden && !el.color && (el.text ?? null) === null && !el.font && !el.size);

// `paint`: what a colour override paints - 'text' (CSS color) or 'none' (an SVG line reads
// the colour itself; a picture has none).
export function elementStyle(el, size, paint = 'text') {
  if (!el) return {};
  const style = {};
  if (el.dx || el.dy) style.translate = `${((el.dx || 0) / 100) * size.w}px ${((el.dy || 0) / 100) * size.h}px`;
  if ((el.scale ?? 1) !== 1) style.scale = String(el.scale);
  if (el.hidden) style.visibility = 'hidden';
  if (el.color && paint === 'text') style.color = el.color;
  if (el.font && paint === 'text') style.fontFamily = `"${el.font}", sans-serif`;
  if (el.size && paint === 'text') style.fontSize = `${el.size}px`;
  return style;
}

// Wraps one element (a DOM element, or a part below that passes its props on) with its id.
// Its override is applied in place, without adding DOM, so the template's CSS still fits. In
// the studio (`grab` set) a press on it selects it and starts a move.
// `kind`: 'text' (decorative words: colour and wording), 'block' (a slide's own text field:
// colour), 'shape' (colour), 'line' (an SVG line: colour), 'image' (no colour).
export function Movable({ id, kind = 'shape', label, children }) {
  const { elements, size, grab, selected } = useElements();
  const child = Children.only(children);
  const el = elements?.[id];
  const props = {
    'data-el': id,
    'data-el-kind': kind,
    'data-el-label': label || undefined,
    style: { ...child.props.style, ...elementStyle(el, size, kind === 'image' || kind === 'line' ? 'none' : 'text') },
  };
  if (isMoved(el)) props['data-el-moved'] = '';
  if (grab) {
    props.className = `${child.props.className || ''} tpl-el${selected === id ? ' sel' : ''}`.trim();
    const own = child.props.onPointerDown;
    props.onPointerDown = (e) => { own?.(e); grab(e, id); };
  }
  return kind === 'text' && el?.text != null ? cloneElement(child, props, el.text) : cloneElement(child, props);
}

// The override colour of an element, for SVG parts that paint their own strokes.
export const useElementColor = (id) => useElements().elements?.[id]?.color || null;

// An element id from a field path: 'title', ['items', 0, 'label'] -> 'items-0-label'.
export const fieldId = (steps) => steps.join('-').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);

// One field's text. Read-only it's plain text (nothing when empty); editable it's typed into
// in place: Enter or clicking away keeps it, Esc puts it back. Each field is also a movable
// text block, with an id from its path.
export function T({ path, as: Tag = 'span', className = '', style, label, el }) {
  const { fields, sample, edit } = useTemplate();
  const steps = Array.isArray(path) ? path : [path];
  const value = getField(fields, steps) ?? '';
  if (!edit && !value) return null;
  return (
    <Movable id={el || fieldId(steps)} kind="block">
      {edit ? (
        <Editable as={Tag} className={className} style={style} value={String(value)} hint={String(getField(sample, steps) ?? '')}
          label={label || steps.join(' ')} onCommit={(next) => edit(steps, next)} />
      ) : <Tag className={className} style={style}>{value}</Tag>}
    </Movable>
  );
}

function Editable({ as: Tag, className, style, value, hint, label, onCommit, ...rest }) {
  const ref = useRef(null);
  // Uncontrolled while typing (so the caret never jumps); outside changes are copied in.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.textContent !== value) el.textContent = value;
  }, [value]);
  return (
    <Tag {...rest} ref={ref} className={`tpl-edit ${className}`} style={style} contentEditable="plaintext-only" suppressContentEditableWarning
      role="textbox" aria-label={`Edit ${label}`} data-hint={hint} spellCheck
      onPointerDown={(e) => { stop(e); rest.onPointerDown?.(e); }}
      onBlur={(e) => {
        const next = e.currentTarget.textContent.replace(/\s+/g, ' ').trim();
        if (next !== value) onCommit(next);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
        if (e.key === 'Escape') { e.currentTarget.textContent = value; e.currentTarget.blur(); }
      }} />
  );
}

// The slide's picture, filling its box exactly (the box has the picture's aspect ratio).
// Editable, a click opens the picture menu (regenerate, replace, remove). A movable element.
export function Pic({ className = '', el = 'pic' }) {
  const { pictureUrl, onPicture, index, templateKey } = useTemplate();
  const art = pictureUrl
    ? <img className="tpl-pic-img" src={pictureUrl} alt="" draggable={false} />
    : <PlaceholderArt kind={templateKey} />;
  if (!onPicture) return <Movable id={el} kind="image"><div className={`tpl-pic ${className}`}>{art}</div></Movable>;
  return (
    <Movable id={el} kind="image">
      <button type="button" className={`tpl-pic tpl-pic-btn ${className}`} onPointerDown={stop} onClick={() => onPicture(index)}
        aria-label={`Change slide ${index + 1}'s picture`} title="Regenerate or replace this picture">
        {art}
        <span className="tpl-pic-hint">Change picture</span>
      </button>
    </Movable>
  );
}

export function Logo({ className = '', text = 'LOGO', el = 'logo' }) {
  const { brand } = useTemplate();
  return (
    <Movable id={el} kind="image">
      <span className={`tpl-logo ${className}`}>
        {brand.logoUrl ? <img src={brand.logoUrl} alt="" /> : text}
      </span>
    </Movable>
  );
}

export function Avatar({ className = '', el = 'photo' }) {
  const { brand } = useTemplate();
  return (
    <Movable id={el} kind="image">
      <span className={`tpl-avatar ${className}`}>
        {brand.photoUrl ? <img src={brand.photoUrl} alt="" /> : <PersonGlyph />}
      </span>
    </Movable>
  );
}

// "Dr. Kavya Rao / General Physician" with the doctor's photo. Placeholders until set.
export function DoctorChip({ className = '', inline = false, el = 'doctor' }) {
  const { brand } = useTemplate();
  const name = brand.name || 'Dr. Your Name';
  const role = brand.role || 'Your specialty';
  return (
    <Movable id={el} kind="block">
      <span className={`tpl-doctor ${inline ? 'inline' : ''} ${className}`}>
        <Avatar />
        <span className="tpl-doctor-text">
          <b>{name}</b>
          {inline ? <span> · {role}</span> : <span>{role}</span>}
        </span>
      </span>
    </Movable>
  );
}

// The doctor's logo or photo as placed in the studio (design.logo_position / photo_position):
// a corner, or hidden. Templates with corner rows show them inline in that corner's row.
const BADGE_DEFAULTS = { logo: 'tr', photo: 'br' };
export function badgeCorner(design, which) {
  return design?.[`${which}_position`] || BADGE_DEFAULTS[which];
}

export function Badge({ which, className = '' }) {
  const { brand } = useTemplate();
  const url = which === 'logo' ? brand.logoUrl : brand.photoUrl;
  const initials = which === 'logo' ? brand.clinicInitials : brand.doctorInitials;
  return (
    <Movable id={which} kind="image">
      <span className={`tpl-badge tpl-badge-${which} ${className}`}>
        {url ? <img src={url} alt="" /> : (initials || (which === 'logo' ? 'LOGO' : <PersonGlyph />))}
      </span>
    </Movable>
  );
}

// The badges placed in `corner` ('tl' | 'tr' | 'bl' | 'br'), logo first.
export function CornerBadges({ corner }) {
  const { design } = useTemplate();
  return ['logo', 'photo'].filter((w) => badgeCorner(design, w) === corner).map((w) => <Badge key={w} which={w} />);
}

// A row along the top or bottom edge: `left` and `right` content, with the doctor's logo and
// photo joining whichever side they're placed on (outermost), so they never overlap the text.
export function CornerRow({ edge = 'top', left = null, right = null, className = '' }) {
  const v = edge === 'top' ? 't' : 'b';
  return (
    <div className={`tpl-corner-row ${edge} ${className}`}>
      <div className="tpl-corner left"><CornerBadges corner={`${v}l`} />{left}</div>
      <div className="tpl-corner right">{right}<CornerBadges corner={`${v}r`} /></div>
    </div>
  );
}

// The doctor's name and clinic as plain slide text (placeholders until set).
// Off when the doctor turns their name off in the studio (design.doctor_name).
export const showsDoctorName = (design) => design?.doctor_name !== false;

export function DoctorName({ className = '', el = 'doctor' }) {
  const { brand, design } = useTemplate();
  if (!showsDoctorName(design)) return null;
  return <Movable id={el} kind="text"><span className={className}>{doctorName(brand)}</span></Movable>;
}

export function ClinicName({ className = '', el = 'clinic' }) {
  const { brand } = useTemplate();
  return <Movable id={el} kind="text"><span className={className}>{brand.clinic || doctorRole(brand)}</span></Movable>;
}

// Shrinks the text inside `ref`'s box from `max` px until its block fits the box (long words
// included), again once web fonts have loaded and while it's typed into. The box's first
// child is measured, not the box's scroll size, so glyphs running past a tight line height
// don't count. A size the doctor set on the element itself still wins.
export function useFit(ref, deps, max, min) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    let alive = true;
    const fit = () => {
      if (!alive) return;
      const text = box.firstElementChild;
      if (!text) return;
      let size = max;
      box.style.fontSize = `${size}px`;
      while (size > min && (text.offsetHeight > box.clientHeight + 1 || text.scrollWidth > box.clientWidth + 1)) {
        size -= 2;
        box.style.fontSize = `${size}px`;
      }
    };
    fit();
    document.fonts?.ready.then(fit);
    box.addEventListener('input', fit);
    return () => {
      alive = false;
      box.removeEventListener('input', fit);
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

export const doctorName = (brand) => brand.name || 'Dr. Your Name';
export const doctorRole = (brand) => brand.role || 'Your specialty';

export const pad = (n) => String(n).padStart(2, '0');

// Drawn across the whole carousel, so a line runs on from one slide into the next: an SVG as
// wide as every slide side by side, shifted to this slide's stretch of it. `el` makes it a
// movable line or shape; `children(width, color)` gets its override colour (null = its own).
export function Across({ height = 675, top = 0, className = '', el, kind = 'line', children }) {
  const { index, count } = useTemplate();
  const color = useElementColor(el);
  const width = TEMPLATE_WIDTH * count;
  const svg = (
    <svg className={`tpl-across ${className}`} width={width} height={height} viewBox={`0 0 ${width} ${height}`}
      style={{ left: -index * TEMPLATE_WIDTH, top }} aria-hidden="true" focusable="false">
      {children(width, color)}
    </svg>
  );
  return el ? <Movable id={el} kind={kind}>{svg}</Movable> : svg;
}

// --- Line icons (24px grid), picked by position so cards in a row differ ----------------------
const ICON_PATHS = {
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z',
  wind: 'M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8',
  bolt: 'M13 3 5 13h6l-1 8 8-10h-6l1-8Z',
  thermo: 'M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0Z',
  shield: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z',
  home: 'M4 11 12 4l8 7v9H4v-9ZM10 20v-5h4v5',
  umbrella: 'M3 12a9 9 0 0 1 18 0H3ZM12 12v7a2 2 0 0 0 4 0',
  pencil: 'M15 5l4 4L8 20H4v-4L15 5Z',
  chart: 'M4 19V5M4 19h16M8 15l4-4 3 3 5-6',
  calendar: 'M5 6h14v14H5V6ZM5 10h14M9 3v4M15 3v4',
  check: 'M5 12.5 10 17l9-10',
  face: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9 10h.01M15 10h.01M9 15c1.5 1.3 4.5 1.3 6 0',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01',
  pulse: 'M3 12h4l2-5 4 10 2-5h6',
  quote: 'M7 7h4v4c0 3-1.5 5-4 6M15 7h4v4c0 3-1.5 5-4 6',
};

// `el` makes the icon a movable shape (its colour is its stroke).
export function Icon({ name, size = 16, className = '', strokeWidth = 1.9, el }) {
  const svg = (
    <svg className={`tpl-icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={ICON_PATHS[name] || ICON_PATHS.check} />
    </svg>
  );
  return el ? <Movable id={el} kind="shape">{svg}</Movable> : svg;
}

export const cycleIcon = (names, i) => names[i % names.length];

function PersonGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" focusable="false">
      <circle cx="12" cy="9" r="4" fill="currentColor" />
      <path d="M4.5 21c1-4.2 4-6 7.5-6s6.5 1.8 7.5 6Z" fill="currentColor" />
    </svg>
  );
}

// A drawn stand-in for an empty picture box, in the template's own look, so a slide is
// never blank before its picture exists (or after the doctor removes it).
export function PlaceholderArt({ kind }) {
  const common = { width: '100%', height: '100%', viewBox: '0 0 200 200', 'aria-hidden': true, focusable: 'false', className: 'tpl-placeholder' };
  if (kind === 'vitals') {
    return (
      <svg {...common} fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M100 160s-56-34-56-78a30 30 0 0 1 56-15 30 30 0 0 1 56 15c0 44-56 78-56 78Z" stroke="#3BC7F0" />
        <path d="M84 52V34M100 48V26M116 52V34" stroke="#3BC7F0" />
        <path d="M70 120l18-34 14 44 12-22" stroke="#F06B8F" />
      </svg>
    );
  }
  if (kind === 'warm') {
    return (
      <svg {...common}>
        <circle cx="86" cy="86" r="46" fill="#E8483A" /><circle cx="86" cy="86" r="22" fill="#C23A2E" />
        <circle cx="132" cy="124" r="32" fill="#F0705F" /><circle cx="132" cy="124" r="15" fill="#D24C3E" />
        <circle cx="72" cy="140" r="22" fill="#F48A7B" /><circle cx="72" cy="140" r="10" fill="#E0604F" />
        <circle cx="150" cy="70" r="7" fill="#FFC94A" /><circle cx="162" cy="88" r="4" fill="#FFC94A" />
      </svg>
    );
  }
  if (kind === 'guide') {
    return (
      <svg {...common} viewBox="0 0 320 180" fill="none" stroke="#5E7F63" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M60 40v76a16 16 0 1 0 12 0V40a6 6 0 0 0-12 0Z" fill="#E3EBE2" /><path d="M78 56h10M78 70h10M78 84h10" />
        <path d="M160 34 120 48v32c0 28 18 48 40 58 22-10 40-30 40-58V48l-40-14Z" fill="#E3EBE2" /><path d="M160 70v40M140 90h40" />
        <rect x="226" y="58" width="54" height="50" rx="6" /><path d="M226 74h54M240 50v14M266 50v14M242 92l8 8 16-16" />
      </svg>
    );
  }
  if (kind === 'pastel') {
    return (
      <svg {...common}>
        <rect x="88" y="40" width="24" height="120" rx="12" fill="#C9BCF7" />
        <ellipse cx="72" cy="108" rx="30" ry="40" fill="#6A4BE0" /><ellipse cx="128" cy="108" rx="30" ry="40" fill="#6A4BE0" />
        <rect x="92" y="96" width="16" height="26" rx="8" fill="#8E75F0" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="100" cy="100" r="56" fill="#FF6F61" /><circle cx="100" cy="100" r="28" fill="#E5574A" />
      {[[100, 30], [160, 76], [148, 150], [52, 150], [40, 76]].map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M${x} ${y - 9}l8 4.5v9l-8 4.5-8-4.5v-9Z`} fill="#C8F031" />
      ))}
    </svg>
  );
}
