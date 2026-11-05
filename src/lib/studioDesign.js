// Content Studio design model, shared by the on-screen canvas and the PNG export so both
// draw exactly the same slide. Mirrors the backend's StudioDesign (app/schemas/studio.py).
import { faceWeight } from './studioFonts';

// Editing canvas width the design's font size refers to; exports scale it to 1080px.
export const DESIGN_WIDTH = 400;
export const EXPORT_WIDTH = 1080;
export const EXPORT_HEIGHT = 1350;

// Brand preferences store palette names (Settings -> Brand); these are their colours.
export const PALETTES = {
  'Navy / teal': { primary: '#0D519B', accent: '#0E9F9A' },
  'Navy / green': { primary: '#0D519B', accent: '#78B833' },
  'Clinic red / grey': { primary: '#B42318', accent: '#667085' },
  Monochrome: { primary: '#111928', accent: '#667085' },
};
export const INK = '#111928';
export const SURFACE = '#F4F6F8';

export { FONTS, FONT_GROUPS } from './studioFonts';
export const CORNERS = [['tl', 'Top left'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['br', 'Bottom right'], ['hidden', 'Hidden']];

export const GRADIENT_PRESETS = [
  { name: 'Template default', background: { kind: 'template' } },
  { name: 'Clinic blue', background: { kind: 'gradient', from_color: '#0D519B', to_color: '#2A78C2', angle: 160 } },
  { name: 'Night navy', background: { kind: 'gradient', from_color: '#083464', to_color: '#111928', angle: 160 } },
  { name: 'Mint', background: { kind: 'gradient', from_color: '#F1F8E7', to_color: '#EAF2FB', angle: 160 } },
  { name: 'Cream', background: { kind: 'gradient', from_color: '#FFF8E6', to_color: '#F4F6F8', angle: 160 } },
];
export const BACKGROUND_COLOURS = ['#FFFFFF', '#F4F6F8', '#EAF2FB', '#F1F8E7', '#0D519B', '#111928'];
export const TEXT_COLOURS = ['#FFFFFF', '#111928', '#0D519B', '#5F9226', '#8A5A00', '#8C1F26'];

// The colours slides are drawn with: the ones the doctor picked (their brand colours, else
// their main gradient's ends), and their palette's only when they picked none.
export function brandKit(settings) {
  const brand = settings?.brand_preferences || {};
  const picked = chosenColours(brand);
  if (picked.length) {
    return { primary: picked[0], accent: picked[1] || darkerShade(picked[0]), ink: INK, surface: SURFACE };
  }
  const palette = PALETTES[brand.palette] || PALETTES['Navy / teal'];
  return { primary: palette.primary, accent: palette.accent, ink: INK, surface: SURFACE };
}

// Mirrors chosen_colours() in the backend (app/services/brand_colours.py), which also makes
// the AI pictures in these colours.
export function chosenColours(brandPreferences) {
  const brand = brandPreferences || {};
  const colours = Array.isArray(brand.brand_colors) ? brand.brand_colors.filter((c) => HEX.test(c || '')) : [];
  const gradients = [brand.brand_gradient, ...(Array.isArray(brand.brand_gradients) ? brand.brand_gradients : [])];
  gradients.forEach((g) => {
    if (g && HEX.test(g.from_color || '') && HEX.test(g.to_color || '')) colours.push(g.from_color, g.to_color);
  });
  return [...new Set(colours.map((c) => c.toUpperCase()))];
}

// Each end of the background, for contrast and for drawing.
export function backgroundStops(background, kit) {
  if (background.kind === 'solid') return [background.color, background.color];
  if (background.kind === 'gradient') return [background.from_color, background.to_color];
  return [kit.primary, kit.primary];
}

export function backgroundCss(background, kit) {
  if (background.kind === 'gradient') {
    return `linear-gradient(${background.angle}deg, ${background.from_color}, ${background.to_color})`;
  }
  return backgroundStops(background, kit)[0];
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// WCAG contrast ratio between two colours (1 to 21).
export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Text must clearly stand out: WCAG AA for normal text.
export const MIN_CONTRAST = 4.5;

// What the words actually sit on. On a photo that's the readability panel drawn behind the
// text (SCRIM below), judged as if over a mid-grey picture; otherwise the background's stops.
function textBackdrops(design, kit, slide) {
  if (slide?.background_image) return [slide.background_image.tone === 'light' ? '#E6E6E6' : '#363E4C'];
  return backgroundStops(design.background, kit);
}

// White or ink, whichever stands out more against every backdrop.
function bestOf(backdrops) {
  const worst = (color) => Math.min(...backdrops.map((bg) => contrastRatio(color, bg)));
  return worst('#FFFFFF') >= worst(INK) ? '#FFFFFF' : INK;
}

// The colour the slide's words are drawn in. "auto" picks white or ink; a chosen colour is
// kept only while it clearly contrasts with what it sits on, so text is never lost in a
// background of the same shade.
export function slideTextColor(design, kit, slide) {
  const backdrops = textBackdrops(design, kit, slide);
  if (design.text_color !== 'auto' && backdrops.every((bg) => contrastRatio(design.text_color, bg) >= MIN_CONTRAST)) {
    return design.text_color;
  }
  return slide?.background_image ? (slide.background_image.tone === 'light' ? INK : '#FFFFFF') : bestOf(backdrops);
}

export function resolveTextColor(design, kit) {
  return slideTextColor(design, kit, null);
}

// True when the chosen text colour was swapped for a readable one on this slide.
export function textColorAdjusted(design, kit, slide) {
  return design.text_color !== 'auto' && slideTextColor(design, kit, slide) !== design.text_color;
}

export const DEFAULT_BACKGROUND_IMAGE = { overlay: 40, tone: 'dark', span: 1, part: 0 };

export function overlayColor({ overlay = 40, tone = 'dark' }) {
  const rgb = tone === 'light' ? '255, 255, 255' : '17, 25, 40';
  return `rgba(${rgb}, ${overlay / 100})`;
}

// The readability panel behind the words on a photo slide.
export function scrimColor({ tone = 'dark' }) {
  return tone === 'light' ? 'rgba(255, 255, 255, 0.82)' : 'rgba(9, 22, 44, 0.64)';
}

// A slide's photo as one part of a picture laid across `span` neighbouring slides: where
// the whole picture sits relative to this slide (x offset and width, in slide widths).
export function photoStrip(background) {
  const span = Math.max(1, background?.span || 1);
  const part = Math.min(span - 1, Math.max(0, background?.part || 0));
  return { span, part };
}

// The carousel as one design: shapes and a line that carry across the slide edges, so
// slide N ends where slide N+1 picks up. All positions on a w x h slide.
export function continuity(index, count, w, h, m) {
  const threadY = h - m.pad * 2.2 - m.photo;
  const ring = (seam) => ({ cy: h * (seam % 2 ? 0.25 : 0.15), r: w * (seam % 2 ? 0.17 : 0.22) });
  const rings = [];
  if (index > 0) rings.push({ cx: 0, ...ring(index - 1) });
  if (index < count - 1) rings.push({ cx: w, ...ring(index) });
  return {
    threadY,
    threadFrom: index === 0 ? m.pad : 0,
    threadTo: index === count - 1 ? w * 0.5 : w,
    stop: index === count - 1 ? w * 0.5 : null,
    station: m.pad,
    arrow: index < count - 1,
    rings,
    line: Math.max(1, 1.5 * (m.pad / 16)),
  };
}

export function describeSlideBackground(design, slide) {
  if (!slide?.background_image) return describeBackground(design.background);
  const { overlay = 40, tone = 'dark' } = slide.background_image;
  const { span, part } = photoStrip(slide.background_image);
  const across = span > 1 ? ` · part ${part + 1} of ${span}` : '';
  return overlay ? `Photo${across} · ${overlay}% ${tone} tint` : `Photo${across}`;
}

export function hslToHex(hue, saturation = 70, lightness = 45) {
  const s = saturation / 100;
  const l = lightness / 100;
  const k = (n) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

// The hue (0-359) under a click on a .hue-wheel.
export function hueFromPointer(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  const angle = Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2));
  return Math.round(((angle * 180) / Math.PI + 360) % 360);
}

// --- Brand colours (Settings -> Brand, and the sign-up colour panel) -----------------------
export const MAX_BRAND_COLOURS = 8;
export const MAX_BRAND_GRADIENTS = 6; // the backend's MAX_BRAND_GRADIENTS
export const BRAND_GRADIENT_ANGLE = 160;
const HEX = /^#[0-9A-F]{6}$/i;

export function darkerShade(hex, amount = 0.35) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${channels.map((c) => Math.round(c * (1 - amount)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

// The gradient a carousel without photos is drawn on. Mirrors brand_background() in the
// backend (app/services/studio_design.py): the doctor's own gradient, else their first two
// brand colours (one colour fades into a deeper shade of itself), else their palette's.
export function brandGradient(brandPreferences) {
  const brand = brandPreferences || {};
  const g = brand.brand_gradient;
  if (g && HEX.test(g.from_color || '') && HEX.test(g.to_color || '')) {
    return { kind: 'gradient', from_color: g.from_color.toUpperCase(), to_color: g.to_color.toUpperCase(), angle: g.angle ?? BRAND_GRADIENT_ANGLE };
  }
  const picked = Array.isArray(brand.brand_colors) && brand.brand_colors.every((c) => HEX.test(c)) ? [...new Set(brand.brand_colors.map((c) => c.toUpperCase()))] : [];
  const palette = PALETTES[brand.palette] || PALETTES['Navy / teal'];
  const [from, to] = picked.length >= 2 ? picked : picked.length ? [picked[0], darkerShade(picked[0])] : [palette.primary, palette.accent];
  return { kind: 'gradient', from_color: from, to_color: to, angle: BRAND_GRADIENT_ANGLE };
}

// The backend's StudioDesign defaults, for drawing before a project has a saved design.
export const DEFAULT_DESIGN = {
  background: { kind: 'template' }, text_color: 'auto', font_family: 'Sora', font_size: 27, photo_position: 'br', logo_position: 'tr', doctor_name: true,
};

export const DEFAULT_LAYOUT = { x: 8, y: 40 };
export const MIN_BOX_WIDTH = 15; // % of the canvas
export const SCALE_RANGE = [0.5, 2.5];

// Every size on a slide, at a given scale (canvas width / DESIGN_WIDTH). The DOM canvas and
// the PNG export both read these, which is what keeps an export identical to the screen.
export function metrics(scale, design) {
  return {
    pad: 16 * scale,
    kicker: 10 * scale,
    logo: 40 * scale,
    photo: 44 * scale,
    ring: 2 * scale,
    footer: 10 * scale,
    heading: design.font_size * scale,
    body: design.font_size * 0.5 * scale,
    gap: 10 * scale,
    textWidth: 0.84,
  };
}

// The slide's text box on a w x h canvas: where it sits, how wide it is (side handles) and
// its text sizes (the design's size times the slide's corner-handle scale). The canvas and
// the export both use it, so a resized box exports exactly as shown.
export function textBox(layout, w, h, m) {
  const l = layout || DEFAULT_LAYOUT;
  const scale = l.scale ?? 1;
  const left = (l.x / 100) * w;
  const heading = m.heading * scale;
  const width = l.w
    ? Math.max((MIN_BOX_WIDTH / 100) * w, Math.min((l.w / 100) * w, w - left))
    : Math.max(heading * 3, Math.min(m.textWidth * w, w - m.pad - left));
  return { left, top: (l.y / 100) * h, width, heading, body: m.body * scale, gap: m.gap * scale };
}

// Bold / italic / underline for a slide's heading and body.
export function textWeights(style, family) {
  return {
    heading: faceWeight(family, style?.bold ? 800 : 700, style?.bold),
    body: style?.bold ? 700 : 500,
    italic: Boolean(style?.italic),
    underline: Boolean(style?.underline),
  };
}

// Where a corner badge sits (top-left of its box), for a badge of `size` on a w x h canvas.
export function cornerOrigin(corner, size, w, h, pad) {
  return {
    x: corner === 'tl' || corner === 'bl' ? pad : w - pad - size,
    y: corner === 'tl' || corner === 'tr' ? pad : h - pad - size,
  };
}

export function describeBackground(background) {
  if (background.kind === 'template') return 'Template default';
  if (background.kind === 'solid') return `Solid ${background.color}`;
  const preset = GRADIENT_PRESETS.find((p) => p.background.kind === 'gradient'
    && p.background.from_color === background.from_color && p.background.to_color === background.to_color);
  return preset ? `${preset.name} gradient` : 'Custom gradient';
}

export function initialsOf(text = '') {
  const words = text.replace(/^Dr\.?\s+/i, '').split(/\s+/).filter(Boolean);
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase() || 'MS';
}
