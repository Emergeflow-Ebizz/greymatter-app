import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TEMPLATES, TEMPLATE_HEIGHT, TEMPLATE_WIDTH, setField, templateFonts } from '../../lib/carouselTemplates';
import { backgroundCss, backgroundStops, photoStrip } from '../../lib/studioDesign';
import { loadFontCss } from '../../lib/studioFonts';
import { ElementsContext, TemplateContext } from './parts';
import { ElementOverlay, useElementGrab, useMovedInline } from './ElementEditor';
import Vitals from './Vitals';
import Warm from './Warm';
import Guide from './Guide';
import Pastel from './Pastel';
import Snapshot from './Snapshot';
import Circles from './Circles';
import '../../styles/templates.css';

const LAYOUTS = { vitals: Vitals, warm: Warm, guide: Guide, pastel: Pastel, snapshot: Snapshot, circles: Circles };

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) / 255 || 0)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const rgba = (hex, alpha) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// How the slide's background is drawn. "template": the design's own. "brand": the doctor's
// colours run across the carousel exactly as picked, no veil; when they'd fight the template's
// text colours, `ink` flips its free-standing text instead (templates.css).
// "photo": the AI background behind, tinted with the template's base colour so the text reads.
function backgroundLayer({ meta, index, count, design, kit, photo, photoUrl }) {
  if (photo && photoUrl) {
    const strip = photoStrip(photo);
    return {
      mode: 'photo', style: { backgroundColor: meta.base[index % meta.base.length] },
      under: (
        <>
          <img className="tpl-photo" src={photoUrl} alt="" draggable={false} style={{ width: `${strip.span * 100}%`, left: `${-strip.part * 100}%` }} />
          <span className="tpl-veil" style={{ background: rgba(meta.base[index % meta.base.length], meta.tone === 'dark' ? 0.62 : 0.7) }} />
        </>
      ),
    };
  }
  const background = design?.background;
  if (background && (background.kind === 'gradient' || background.kind === 'solid')) {
    const fill = backgroundCss(background, kit);
    const stops = backgroundStops(background, kit);
    // Above about 0.2, dark text reads better on it than white does.
    const light = (luminance(stops[0]) + luminance(stops[1])) / 2 > 0.2;
    const ink = meta.tone === 'dark' ? (light ? 'ink-dark' : '') : (light ? '' : 'ink-light');
    const style = fill.startsWith('linear-gradient')
      ? { backgroundImage: fill, backgroundSize: `${count * 100}% 100%`, backgroundPosition: count > 1 ? `${Math.round((index / (count - 1)) * 10000) / 100}% 0%` : '0% 0%' }
      : { backgroundColor: fill };
    return { mode: 'brand', style, ink, under: null };
  }
  return { mode: 'template', style: {}, ink: '', under: null };
}

// One slide of a designed template, drawn on its 540x675 canvas and scaled to its box (or
// at exactly 540px wide with `fixed`, for export). Editable, every text is typed into in place
// and the picture opens its menu; `onChange` gets the whole new slide. With `onElementChange`
// too, its design elements are selected, moved, scaled and restyled in place (ElementEditor).
const SIZE = { w: TEMPLATE_WIDTH, h: TEMPLATE_HEIGHT };

export default function TemplateSlide({
  layout, slide, index, count = 4, brand = {}, pictureUrl = null, backgroundUrl = null, design = null, kit = null,
  editable = false, onChange, onPicture, fixed = false, selectedElement = null, onSelectElement, onElementChange,
}) {
  const frame = useRef(null);
  const canvas = useRef(null);
  const interactive = Boolean(editable && onElementChange);
  const elements = slide?.elements;
  const grab = useElementGrab({ rootRef: canvas, elements, onSelect: onSelectElement, onChange: onElementChange });
  useMovedInline(canvas, [elements, layout, index, count]);
  const [width, setWidth] = useState(TEMPLATE_WIDTH);
  const meta = TEMPLATES[layout];
  const Layout = LAYOUTS[layout];

  useEffect(() => { loadFontCss(templateFonts(layout)); }, [layout]);
  useLayoutEffect(() => {
    const el = frame.current;
    if (fixed || !el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || TEMPLATE_WIDTH));
    observer.observe(el);
    return () => observer.disconnect();
  }, [fixed]);

  const value = useMemo(() => ({
    templateKey: layout,
    fields: slide?.template || {},
    sample: meta?.sample[index] || {},
    edit: editable && onChange ? (path, next) => onChange(setField(slide, path, next)) : null,
    index,
    count,
    brand,
    pictureUrl,
    onPicture: editable ? onPicture : null,
  }), [layout, meta, index, count, brand, pictureUrl, editable, onChange, onPicture, slide]);
  const elementsValue = useMemo(() => ({
    elements: elements || {}, size: SIZE, grab: interactive ? grab : null, selected: interactive ? selectedElement : null,
  }), [elements, interactive, grab, selectedElement]);

  if (!meta || !Layout) return null;
  const bg = backgroundLayer({ meta, index, count, design, kit, photo: slide?.background_image, photoUrl: backgroundUrl });
  const scale = fixed ? 1 : width / TEMPLATE_WIDTH;
  const fonts = { '--tpl-heading': `"${meta.fonts.heading}"`, '--tpl-body': `"${meta.fonts.body}"`, '--tpl-mono': `"${meta.fonts.mono || meta.fonts.body}"` };

  return (
    <div ref={frame} className={`tpl-frame ${fixed ? 'fixed' : ''}`} aria-label={`Slide ${index + 1} of ${count}`}>
      <div ref={canvas} className={`tpl tpl-${layout} tpl-s${index + 1} mode-${bg.mode} ${bg.ink || ''} ${editable ? 'editable' : ''} ${interactive ? 'elements-on' : ''}`}
        style={{ width: TEMPLATE_WIDTH, height: TEMPLATE_HEIGHT, transform: scale === 1 ? undefined : `scale(${scale})`, ...fonts, ...bg.style }}
        onPointerDown={interactive ? () => onSelectElement?.(null) : undefined}>
        {bg.under}
        <TemplateContext.Provider value={value}>
          <ElementsContext.Provider value={elementsValue}>
            <Layout />
          </ElementsContext.Provider>
        </TemplateContext.Provider>
      </div>
      {interactive && selectedElement && (
        <ElementOverlay frameRef={frame} rootRef={canvas} id={selectedElement} elements={elements} version={width}
          onChange={onElementChange} onSelect={onSelectElement} />
      )}
    </div>
  );
}
