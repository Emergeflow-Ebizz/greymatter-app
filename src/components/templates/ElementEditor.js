import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { isPlainElement } from './parts';
import { FONTS, loadFontCss } from '../../lib/studioFonts';

// Studio editing of a slide's design elements (see Movable in parts.js): a press selects an
// element and drags it, the outline's corners scale it, and a small toolbar recolours,
// re-words, hides or resets it. Works for template slides and the plain studio canvas alike.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, step) => Math.round(v / step) * step;
export const SCALE_LIMITS = [0.3, 3];
export const MAX_ELEMENT_TEXT = 300;
export const SIZE_LIMITS = [6, 240];

const LABELS = {
  kicker: 'Kicker', title: 'Title', body: 'Body text', note: 'Note', quote: 'Quote', cta: 'Call to action', logo: 'Clinic logo',
  photo: 'Doctor photo', pic: 'Picture', doctor: 'Doctor name', footer: 'Footer', flow: 'Flow line', tag: 'Slide tag', ecg: 'ECG line',
  ruler: 'Ruler', swipe: 'Swipe hint', reviewed: 'Reviewed by', disclaimer: 'Disclaimer', 'bg-shapes': 'Background shapes',
  heartbeat: 'Heartbeat line', wave: 'Wave line', dotted: 'Dotted line', climb: 'Rising line', page: 'Page number',
  progress: 'Progress bar', 'quote-mark': 'Quote mark', items_label: 'List label', 'items-label': 'List label',
};

// "Step number 2" from 'step-n-1'; ids of list items read as "Items 1 text".
export function elementLabel(id) {
  if (LABELS[id]) return LABELS[id];
  const indexed = id.match(/^(.*?)-(\d+)(-.*)?$/);
  if (indexed) {
    const base = LABELS[indexed[1]] || indexed[1].replace(/[-_]/g, ' ');
    const rest = indexed[3] ? ` ${indexed[3].slice(1).replace(/[-_]/g, ' ')}` : '';
    return `${base.charAt(0).toUpperCase()}${base.slice(1)} ${Number(indexed[2]) + 1}${rest}`;
  }
  const words = id.replace(/[-_]/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// The part of `node` inside `root`, in percent of the root (a line can run off the slide).
function visibleCentre(node, root) {
  const R = root.getBoundingClientRect();
  const r = node.getBoundingClientRect();
  const left = Math.max(r.left, R.left);
  const right = Math.min(r.right, R.right);
  const top = Math.max(r.top, R.top);
  const bottom = Math.min(r.bottom, R.bottom);
  const cx = right > left ? (left + right) / 2 : r.left + r.width / 2;
  const cy = bottom > top ? (top + bottom) / 2 : r.top + r.height / 2;
  return { R, x: clamp(((cx - R.left) / R.width) * 100, 0, 100), y: clamp(((cy - R.top) / R.height) * 100, 0, 100) };
}

function follow(onMove) {
  const up = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

// Moves an element with the pointer, keeping its centre on the canvas.
function startMove(e, id, root, state) {
  const node = root?.querySelector(`[data-el="${id}"]`);
  if (!node) return;
  const { R, x, y } = visibleCentre(node, root);
  if (!R.width || !R.height) return;
  const start = state.current.elements?.[id] || {};
  const x0 = e.clientX;
  const y0 = e.clientY;
  follow((ev) => {
    const ddx = clamp(((ev.clientX - x0) / R.width) * 100, -x, 100 - x);
    const ddy = clamp(((ev.clientY - y0) / R.height) * 100, -y, 100 - y);
    state.current.onChange(id, {
      ...start,
      dx: round(clamp((start.dx || 0) + ddx, -100, 100), 0.1),
      dy: round(clamp((start.dy || 0) + ddy, -100, 100), 0.1),
    });
  });
}

// What Movable calls on a press: select, and drag unless it's a text being typed into or a
// picture's button (those move with the outline's grip).
export function useElementGrab({ rootRef, elements, onSelect, onChange }) {
  const state = useRef(null);
  state.current = { elements, onSelect, onChange };
  return useCallback((e, id) => {
    if (e.button > 0) return;
    e.stopPropagation();
    state.current.onSelect?.(id);
    if (e.target.closest?.('.tpl-edit, .tpl-pic-btn')) return;
    e.preventDefault();
    startMove(e, id, rootRef.current, state);
  }, [rootRef]);
}

// Transforms don't apply to inline boxes: a moved or scaled inline text becomes inline-block.
export function useMovedInline(rootRef, deps) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.querySelectorAll('[data-el]').forEach((node) => {
      const moved = node.hasAttribute('data-el-moved');
      if (moved && !node.dataset.elInline && getComputedStyle(node).display === 'inline') {
        node.dataset.elInline = '1';
        node.style.display = 'inline-block';
      } else if (!moved && node.dataset.elInline) {
        delete node.dataset.elInline;
        node.style.display = '';
      }
    });
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

const toHex = (css) => {
  const m = String(css).match(/\d+(\.\d+)?/g);
  if (!m || m.length < 3) return '#0D519B';
  return `#${m.slice(0, 3).map((n) => Math.round(Number(n)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};

const stop = (e) => e.stopPropagation();

// The selected element's outline, handles and toolbar, drawn over the slide in the frame's
// own (unscaled) pixels. `root` is the slide's canvas; `frame` the box the overlay sits in.
export function ElementOverlay({ frameRef, rootRef, id, elements, onChange, onSelect, version }) {
  const [box, setBox] = useState(null);
  const [kind, setKind] = useState('shape');
  const [textOpen, setTextOpen] = useState(false);
  const [current, setCurrent] = useState({ color: '#0D519B', text: '', size: 16, font: '' });
  const [typeable, setTypeable] = useState(false);
  const state = useRef(null);
  state.current = { elements, onSelect, onChange };
  const el = elements?.[id] || {};

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const node = rootRef.current?.querySelector(`[data-el="${id}"]`);
    if (!frame || !node) {
      setBox(null);
      return;
    }
    const F = frame.getBoundingClientRect();
    const r = node.getBoundingClientRect();
    const left = clamp(r.left - F.left, 0, F.width);
    const top = clamp(r.top - F.top, 0, F.height);
    setBox({
      left, top, width: clamp(r.right - F.left, 0, F.width) - left, height: clamp(r.bottom - F.top, 0, F.height) - top,
      frameWidth: F.width, frameHeight: F.height,
    });
    setKind(node.dataset.elKind || 'shape');
    const cs = getComputedStyle(node);
    const font = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    setCurrent({ color: toHex(cs.color), text: node.textContent.trim(), size: Math.round(parseFloat(cs.fontSize) || 16), font });
    // Typeface and size: for words on a designed template slide.
    setTypeable(Boolean(rootRef.current?.classList.contains('tpl')) && ['text', 'block'].includes(node.dataset.elKind));
  }, [id, version, frameRef, rootRef, JSON.stringify(el)]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => setTextOpen(false), [id]);

  if (!box) return null;
  const set = (patch) => onChange(id, { ...el, ...patch });
  const scaleBy = (step) => set({ scale: round(clamp((el.scale ?? 1) + step, ...SCALE_LIMITS), 0.05) });
  const sizeBy = (step) => set({ size: clamp(Math.round((el.size || current.size) + step), ...SIZE_LIMITS) });
  const pickFont = (font) => {
    if (font) loadFontCss([font]);
    set({ font: font || null });
  };

  const startScale = (e) => {
    e.stopPropagation();
    e.preventDefault();
    const node = rootRef.current?.querySelector(`[data-el="${id}"]`);
    if (!node) return;
    const r = node.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const d0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
    const start = state.current.elements?.[id] || {};
    const s0 = start.scale ?? 1;
    follow((ev) => {
      const d = Math.hypot(ev.clientX - cx, ev.clientY - cy);
      state.current.onChange(id, { ...start, scale: round(clamp((s0 * d) / d0, ...SCALE_LIMITS), 0.01) });
    });
  };

  const startGrip = (e) => {
    e.stopPropagation();
    e.preventDefault();
    startMove(e, id, rootRef.current, state);
  };

  const above = box.top > 46;
  const toolbarStyle = {
    left: clamp(box.left, 4, Math.max(4, box.frameWidth - (typeable ? 430 : 250))),
    top: above ? box.top - 40 : Math.min(box.top + box.height + 6, box.frameHeight - 38),
  };
  const colourable = kind !== 'image';

  return (
    <>
      <div className="el-box" style={{ left: box.left, top: box.top, width: box.width, height: box.height }} aria-hidden="true">
        {['tl', 'tr', 'bl', 'br'].map((h) => <span key={h} className={`el-handle ${h}`} onPointerDown={startScale} />)}
        <span className="el-grip" title="Drag to move" onPointerDown={startGrip} />
      </div>
      <div className="el-toolbar" style={toolbarStyle} role="toolbar" aria-label={`${elementLabel(id)} element`} onPointerDown={stop}>
        <span className="el-name">{elementLabel(id)}</span>
        <button type="button" aria-label="Smaller" title="Smaller" disabled={(el.scale ?? 1) <= SCALE_LIMITS[0]} onClick={() => scaleBy(-0.1)}>−</button>
        <button type="button" aria-label="Larger" title="Larger" disabled={(el.scale ?? 1) >= SCALE_LIMITS[1]} onClick={() => scaleBy(0.1)}>+</button>
        {colourable && (
          <label className="el-colour" title="Colour">
            <input type="color" aria-label="Element colour" value={el.color || current.color} onChange={(e) => set({ color: e.target.value.toUpperCase() })} />
          </label>
        )}
        {kind === 'text' && (
          <button type="button" className={textOpen ? 'on' : ''} aria-pressed={textOpen} onClick={() => setTextOpen((o) => !o)}>Text</button>
        )}
        {typeable && (
          <>
            <select className="el-font" aria-label="Typeface" title="Typeface" value={el.font || ''} onChange={(e) => pickFont(e.target.value)}>
              <option value="">{current.font && !el.font ? `${current.font} (template)` : 'Template typeface'}</option>
              {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
            <button type="button" aria-label="Smaller text" title="Smaller text" onClick={() => sizeBy(-2)}>A-</button>
            <span className="el-size" aria-label="Text size">{el.size || current.size}</span>
            <button type="button" aria-label="Larger text" title="Larger text" onClick={() => sizeBy(2)}>A+</button>
          </>
        )}
        <button type="button" onClick={() => { set({ hidden: true }); onSelect(null); }}>Hide</button>
        <button type="button" disabled={isPlainElement(el)} onClick={() => onChange(id, null)}>Reset</button>
        {textOpen && kind === 'text' && (
          <input className="el-text" aria-label="Element text" maxLength={MAX_ELEMENT_TEXT} autoFocus
            value={el.text ?? current.text} onChange={(e) => set({ text: e.target.value })} />
        )}
      </div>
    </>
  );
}

// The slide's hidden elements, each with a button to bring it back.
export function HiddenElements({ elements, onRestore }) {
  const hidden = Object.entries(elements || {}).filter(([, el]) => el?.hidden);
  if (!hidden.length) return null;
  return (
    <div className="hidden-elements">
      <span className="sub-kicker">Hidden elements</span>
      {hidden.map(([id, el]) => (
        <div key={id} className="hidden-element">
          <span>{elementLabel(id)}</span>
          <button type="button" className="btn btn-xs btn-secondary" onClick={() => onRestore(id, { ...el, hidden: false })}>Show</button>
        </div>
      ))}
    </div>
  );
}

// A slide with one element changed (null or a no-op override drops it).
export function withElement(slide, id, el) {
  const elements = { ...(slide.elements || {}) };
  if (isPlainElement(el)) delete elements[id];
  else {
    const clean = {
      dx: el.dx || 0, dy: el.dy || 0, scale: el.scale ?? 1, hidden: Boolean(el.hidden), color: el.color || null, text: el.text ?? null,
      font: el.font || null, size: el.size || null,
    };
    elements[id] = clean;
  }
  return { ...slide, elements };
}
