// The closing (contact) slide's background: always a gradient that carries on from what the
// carousel's last slide actually shows, so the carousel ends as one design. Worked out here
// from the colours on screen (never written by the AI): the last slide's own photo (sampled
// from the picture, with its readability tint), its stretch of a gradient running across the
// carousel, its flat colour, or the template's own base colour.
import { TEMPLATES } from './carouselTemplates';
import { BRAND_GRADIENT_ANGLE, backgroundStops, photoStrip } from './studioDesign';

const ANGLE = BRAND_GRADIENT_ANGLE;
const INK = [17, 25, 40]; // the dark photo tint (studioDesign overlayColor)
const WHITE = [255, 255, 255];

const HEX = /^#[0-9a-f]{6}$/i;
const valid = (c) => HEX.test(c || '');
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) || 0);
const hex = (c) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
// `a` laid over `b` at `alpha` (0..1), as the eye sees a tint on a photo.
const over = (a, b, alpha) => a.map((v, i) => v * alpha + b[i] * (1 - alpha));
export const mixHex = (a, b, t) => hex(over(rgb(b), rgb(a), t));

function luminance(c) {
  const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// A flat colour as a gentle gradient of itself: a touch deeper (or, when already very dark,
// a touch lighter), so it reads as the same colour, not a new one.
function ownShade(color) {
  const c = rgb(color);
  const toward = luminance(c) < 0.04 ? WHITE : [0, 0, 0];
  return hex(over(toward, c, 0.14));
}

const gradient = (from, to, angle = ANGLE) => ({ kind: 'gradient', from_color: from.toUpperCase(), to_color: to.toUpperCase(), angle });

// The template's base colour behind slide `index` (Pastel Panels changes colour per slide).
const templateBase = (layout, index) => {
  const base = TEMPLATES[layout]?.base || ['#0B1626'];
  return base[index % base.length];
};

// The colours without a photo, worked out at once. `index`/`count`: the last slide's place in
// the carousel (a gradient runs across all of them; the last slide shows its final stretch).
export function plainClosingBackground({ layout = null, design = null, kit = null, index = 0, count = 1 }) {
  const background = design?.background;
  if (background?.kind === 'gradient' && valid(background.from_color) && valid(background.to_color)) {
    const [from, to] = backgroundStops(background, kit);
    const start = count > 1 ? mixHex(from, to, (count - 1) / count) : from;
    return gradient(start, to, background.angle ?? ANGLE);
  }
  if (background?.kind === 'solid' && valid(background.color)) return gradient(background.color, ownShade(background.color));
  if (layout) {
    const base = templateBase(layout, index);
    return gradient(base, ownShade(base));
  }
  // A plain carousel on the template default is drawn in the brand kit's main colour.
  const primary = valid(kit?.primary) ? kit.primary : '#0D519B';
  return gradient(primary, ownShade(primary));
}

// The average colour of the top and of the bottom of the part of `url` the slide shows.
async function sampleColours(url, strip) {
  // Never from the cache: the copy the <img> loaded has no CORS headers (S3 sends them only
  // when asked), and reading pixels needs them. The export reads its pictures the same way.
  const res = await fetch(url, { mode: 'cors', cache: 'no-store', credentials: 'omit' });
  if (!res.ok) throw new Error(`photo ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob());
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 10;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const sw = bitmap.width / strip.span;
  ctx.drawImage(bitmap, sw * strip.part, 0, sw, bitmap.height, 0, 0, 8, 10);
  bitmap.close?.();
  const { data } = ctx.getImageData(0, 0, 8, 10);
  const average = (rows) => {
    const sum = [0, 0, 0];
    let n = 0;
    for (const y of rows) {
      for (let x = 0; x < 8; x++) {
        const i = (y * 8 + x) * 4;
        sum[0] += data[i]; sum[1] += data[i + 1]; sum[2] += data[i + 2]; n++;
      }
    }
    return sum.map((v) => v / n);
  };
  return { top: average([0, 1, 2, 3]), bottom: average([6, 7, 8, 9]) };
}

// With the last slide's photo: the photo's own colours as they look on the slide (under its
// tint, or a template's veil), top to bottom. Falls back to the plain colours if the photo
// can't be read.
export async function closingBackground({ layout = null, design = null, kit = null, slide = null, index = 0, count = 1, photoUrl = null }) {
  const plain = plainClosingBackground({ layout, design, kit, index, count });
  const photo = slide?.background_image;
  if (!photo || !photoUrl) return plain;
  try {
    const { top, bottom } = await sampleColours(photoUrl, photoStrip(photo));
    let tint;
    let alpha;
    if (layout) {
      const meta = TEMPLATES[layout];
      tint = rgb(templateBase(layout, index));
      alpha = meta?.tone === 'dark' ? 0.62 : 0.7; // TemplateSlide's veil over a photo
    } else {
      tint = (photo.tone || 'dark') === 'light' ? WHITE : INK;
      alpha = (photo.overlay ?? 40) / 100;
    }
    return gradient(hex(over(tint, top, alpha)), hex(over(tint, bottom, alpha)), 180);
  } catch {
    return plain;
  }
}

// True when the closing slide's colours come from the template's own look (so its text keeps
// the template's palette), rather than brand colours.
export const usesTemplateLook = ({ layout, design }) => Boolean(layout) && !['gradient', 'solid'].includes(design?.background?.kind);
