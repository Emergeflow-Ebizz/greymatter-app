// Content Studio typefaces. Mirrors STUDIO_FONTS in the backend (app/schemas/studio.py), which
// validates `font_family` and picks a random one for every new project.
//
// Google fonts are loaded on demand (only the face a project uses), so the catalogue can stay
// large without slowing the app down. `weights` lists what Google serves between 400 and 800;
// asking for a weight a family doesn't have makes Google reject the whole stylesheet.

const ALL = [400, 500, 600, 700, 800];
const TO_700 = [400, 500, 600, 700];
const BOOK_BOLD = [400, 700];
const SINGLE = [400];

// Heading face, then [category, weights, body face]. Text faces set their own body copy;
// display, script and handwriting faces pair with Manrope so the small text stays readable.
const CATALOGUE = {
  'Sans serif': [
    ['Sora', ALL, 'Manrope'], ['Manrope', ALL], ['Inter', ALL], ['Poppins', ALL], ['Montserrat', ALL],
    ['Raleway', ALL], ['Nunito', ALL], ['Work Sans', ALL], ['DM Sans', ALL], ['Outfit', ALL],
    ['Plus Jakarta Sans', ALL], ['Lexend', ALL], ['Rubik', ALL], ['Urbanist', ALL], ['Figtree', ALL],
    ['Space Grotesk', TO_700], ['Barlow', ALL], ['Kanit', ALL], ['Josefin Sans', TO_700], ['Quicksand', TO_700],
    ['Mulish', ALL], ['Archivo', ALL], ['Red Hat Display', ALL], ['Lato', BOOK_BOLD], ['Open Sans', ALL],
    ['Source Sans 3', ALL], ['Oswald', TO_700, 'Manrope'], ['Syne', ALL, 'Manrope'], ['Unbounded', ALL, 'Manrope'],
  ],
  Serif: [
    ['Georgia', BOOK_BOLD], ['Playfair Display', ALL, 'Lora'], ['Merriweather', ALL], ['Lora', TO_700],
    ['Libre Baskerville', TO_700], ['DM Serif Display', SINGLE, 'Lora'], ['Cormorant Garamond', TO_700, 'EB Garamond'],
    ['EB Garamond', ALL], ['Crimson Pro', ALL], ['Fraunces', ALL], ['Spectral', ALL], ['Noto Serif', ALL],
    ['Prata', SINGLE, 'Lora'], ['Abril Fatface', SINGLE, 'Lora'], ['Cinzel', ALL, 'Lora'],
  ],
  Slab: [['Bitter', ALL], ['Roboto Slab', ALL], ['Zilla Slab', TO_700], ['Arvo', BOOK_BOLD], ['Alfa Slab One', SINGLE, 'Bitter']],
  Display: [
    ['Bebas Neue', SINGLE], ['Anton', SINGLE], ['Righteous', SINGLE], ['Bungee', SINGLE], ['Archivo Black', SINGLE, 'Archivo'],
    ['Russo One', SINGLE], ['Fredoka', TO_700], ['Baloo 2', ALL], ['Comfortaa', TO_700], ['Titan One', SINGLE],
    ['Lilita One', SINGLE], ['Passion One', BOOK_BOLD],
  ],
  Handwriting: [
    ['Caveat', TO_700], ['Kalam', BOOK_BOLD], ['Patrick Hand', SINGLE], ['Shadows Into Light', SINGLE],
    ['Amatic SC', BOOK_BOLD], ['Indie Flower', SINGLE], ['Permanent Marker', SINGLE], ['Architects Daughter', SINGLE],
  ],
  Script: [
    ['Pacifico', SINGLE], ['Lobster', SINGLE], ['Dancing Script', TO_700], ['Satisfy', SINGLE],
    ['Great Vibes', SINGLE], ['Sacramento', SINGLE], ['Courgette', SINGLE],
  ],
  Monospace: [['Space Mono', BOOK_BOLD], ['JetBrains Mono', ALL], ['IBM Plex Mono', TO_700], ['Courier Prime', BOOK_BOLD]],
};

const TEXT_CATEGORIES = ['Sans serif', 'Serif', 'Slab', 'Monospace'];
const GENERIC = { Serif: 'serif', Slab: 'serif', Handwriting: 'cursive', Script: 'cursive', Monospace: 'monospace' };
const SYSTEM_FONTS = new Set(['Georgia']);

export const FONT_GROUPS = Object.entries(CATALOGUE).map(([category, fonts]) => ({ category, fonts: fonts.map(([name]) => name) }));

const FONT_INFO = Object.fromEntries(Object.entries(CATALOGUE).flatMap(([category, fonts]) => fonts.map(([name, weights, body]) => [
  name, { name, category, weights, body: body || (TEXT_CATEGORIES.includes(category) ? name : 'Manrope') },
])));

export const FONTS = Object.keys(FONT_INFO);

export function fontInfo(family) {
  return FONT_INFO[family] || FONT_INFO.Sora;
}

export function randomFont(except) {
  const choices = FONTS.filter((f) => f !== except);
  return choices[Math.floor(Math.random() * choices.length)];
}

// A CSS / canvas font-family list for a face, quoted, with a generic fallback.
export function fontStack(family) {
  return `"${family}", ${GENERIC[fontInfo(family).category] || 'sans-serif'}`;
}

export function bodyFamily(family) {
  return fontInfo(family).body;
}

// Single-weight display faces are already heavy; drawing them at 700 would make the browser
// smear a fake bold over them. They stay at their own weight unless the slide asks for bold.
export function faceWeight(family, weight, bold) {
  const { weights } = fontInfo(family);
  return weights.length === 1 && !bold ? weights[0] : weight;
}

const stylesheets = new Map();

// Adds the Google Fonts stylesheet for each family (once) and resolves when they have all
// arrived; a stylesheet that fails just leaves the fallback face. Georgia ships with the system.
// The Google Fonts stylesheet for one face, with every weight the studio uses.
export function fontCssHref(family) {
  if (SYSTEM_FONTS.has(family) || !FONT_INFO[family]) return null;
  return `https://fonts.googleapis.com/css2?family=${family.replace(/\s+/g, '+')}:wght@${FONT_INFO[family].weights.join(';')}&display=swap`;
}

export function loadFontCss(families) {
  if (typeof document === 'undefined') return Promise.resolve();
  return Promise.all([...new Set(families)].map((family) => {
    if (SYSTEM_FONTS.has(family) || !FONT_INFO[family]) return null;
    if (!stylesheets.has(family)) {
      stylesheets.set(family, new Promise((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = fontCssHref(family);
        link.onload = resolve;
        link.onerror = resolve;
        document.head.appendChild(link);
      }));
    }
    return stylesheets.get(family);
  }));
}

// Resolves once the design's heading and body faces are ready to draw, e.g. on a PNG export
// canvas, which never waits for a web font by itself.
export async function ensureDesignFonts(design) {
  const heading = fontInfo(design.font_family).name;
  const body = bodyFamily(heading);
  await loadFontCss([heading, body]);
  if (typeof document === 'undefined' || !document.fonts) return;
  const faces = [...fontInfo(heading).weights.map((w) => `${w} 40px "${heading}"`), `500 40px "${body}"`, `700 40px "${body}"`];
  await Promise.all(faces.map((f) => document.fonts.load(f).catch(() => null)));
}
