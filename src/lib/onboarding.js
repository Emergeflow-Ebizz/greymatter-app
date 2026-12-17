// The sign-up flow's data: the specialty tiles, the sample posts its feed preview shows for
// each one, and the helpers that colour those posts with the doctor's own brand.

import { BRAND_GRADIENT_ANGLE } from './studioDesign';

// `value` is what the account stores (the names the rest of the app already knows);
// "Other" stores what the doctor types instead.
export const SPECS = [
  { id: 'cardio', label: 'Cardiology', value: 'Cardiology', d: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7ZM3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27' },
  { id: 'derm', label: 'Dermatology', value: 'Dermatology', d: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' },
  { id: 'ortho', label: 'Orthopaedics', value: 'Orthopaedics', d: 'M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z' },
  { id: 'paeds', label: 'Paediatrics', value: 'Paediatrics', d: 'M9 12h.01M15 12h.01M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1' },
  { id: 'gyn', label: 'Gynaecology', value: 'Obstetrics & Gynaecology (OB-GYN)', d: 'M7 9a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M12 14v8M9 19h6' },
  { id: 'dental', label: 'Dentistry', value: 'Dentistry', d: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01' },
  { id: 'ent', label: 'ENT', value: 'ENT', d: 'M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4' },
  { id: 'eye', label: 'Ophthalmology', value: 'Ophthalmology', d: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0' },
  { id: 'psych', label: 'Psychiatry', value: 'Psychiatry', d: 'M7.9 20A9 9 0 1 0 4 16.1L2 22Z' },
  { id: 'diab', label: 'Diabetology', value: 'Diabetology', d: 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z' },
  { id: 'gp', label: 'General physician', value: 'General medicine', d: 'M11 2v2M5 2v2M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1M8 15a6 6 0 0 0 12 0v-3M18 10a2 2 0 1 0 4 0a2 2 0 1 0 -4 0' },
  { id: 'other', label: 'Other', value: null, d: 'M5 12h14M12 5v14' },
];

// A saved specialization back to its tile ("Other" for anything typed in).
export function specFromValue(value) {
  const v = (value || '').trim().toLowerCase();
  if (!v) return null;
  return SPECS.find((s) => s.value && s.value.toLowerCase() === v) || SPECS.find((s) => s.id === 'other');
}

const POSTS = {
  cardio: [
    ['c', '5 signs your chest pain needs a doctor today'],
    ['m', 'Heart disease only affects older men', 'It affects women and younger adults too. Know your numbers early.'],
    ['t', 'A 10-minute walk after meals is good for your heart. Start today.'],
    ['q', 'Your BP reading at home matters as much as the one in my clinic.'],
    ['c', 'How to read your lipid report'],
  ],
  derm: [
    ['c', 'Sunscreen 101: how much is enough?'],
    ['m', 'Oily skin doesn’t need moisturiser', 'It does. Pick a light, non-comedogenic one.'],
    ['t', 'Monsoon tip: keep skin folds dry to prevent fungal infections.'],
    ['q', 'Don’t pop pimples. It pushes infection deeper and leaves marks.'],
    ['c', 'Hair fall: when to see a dermatologist'],
  ],
  ortho: [
    ['c', 'Desk job? 4 stretches for your lower back'],
    ['m', 'Cracking knuckles causes arthritis', 'Studies haven’t found a link. Ongoing joint pain is still worth a check.'],
    ['t', 'Knee pain on stairs? Strengthening your thigh muscles often helps.'],
    ['q', 'Rest helps an injury heal. Too much rest slows recovery.'],
    ['c', 'Choosing the right footwear for heel pain'],
  ],
  paeds: [
    ['c', 'Fever in children: when to see a doctor'],
    ['m', 'Teething causes high fever', 'Teething may cause mild warmth. A high fever needs a check.'],
    ['t', 'Missed a vaccine dose? Most can be caught up. Ask your paediatrician.'],
    ['q', 'Screens before bed cost your child sleep.'],
    ['c', 'Healthy tiffin ideas kids actually eat'],
  ],
  gyn: [
    ['c', 'PCOS: signs to discuss with your gynaecologist'],
    ['m', 'Irregular periods are always normal', 'Some variation is normal. Ongoing changes are worth a check.'],
    ['t', 'Iron-rich foods matter before and during pregnancy.'],
    ['q', 'A yearly check-up is self-care, not a sign something is wrong.'],
    ['c', 'What to expect at your first antenatal visit'],
  ],
  dental: [
    ['c', 'Brushing right: the 2-minute routine'],
    ['m', 'Bleeding gums are normal', 'Bleeding gums often signal gum disease. Get them checked.'],
    ['t', 'Change your toothbrush when the bristles start to splay.'],
    ['q', 'A small cavity today is a simple filling. Wait, and it may need a root canal.'],
    ['c', 'Your child’s first dental visit: when and why'],
  ],
  ent: [
    ['c', 'Earphones and hearing: 4 habits to protect your ears'],
    ['m', 'Cotton buds clean your ears', 'They push wax deeper. Ears mostly clean themselves.'],
    ['t', 'Blocked nose for weeks? It may be more than a cold.'],
    ['q', 'Ringing in the ears deserves a hearing test.'],
    ['c', 'Snoring: when it’s more than noise'],
  ],
  eye: [
    ['c', 'Screen strain: the 20-20-20 rule'],
    ['m', 'Reading in dim light damages your eyes', 'It strains them but doesn’t cause lasting damage.'],
    ['t', 'Diabetic? Get a yearly eye check, even if your vision seems fine.'],
    ['q', 'Kids who squint at the board need an eye test.'],
    ['c', 'Cataract surgery: what recovery looks like'],
  ],
  psych: [
    ['c', 'Stress or anxiety? Knowing the difference'],
    ['m', 'Therapy is only for serious problems', 'Therapy helps with everyday stress too.'],
    ['t', 'Sleep, movement and routine all support your mental health.'],
    ['q', 'Asking for help is a strength.'],
    ['c', 'How to support a loved one who is struggling'],
  ],
  diab: [
    ['c', 'Understanding your HbA1c report'],
    ['m', 'People with diabetes can never eat fruit', 'Most whole fruits fit a diabetic diet in sensible portions.'],
    ['t', 'Check your feet every day if you have diabetes.'],
    ['q', 'Thyroid symptoms are easy to miss. A simple blood test helps.'],
    ['c', 'Festive season eating with diabetes'],
  ],
  gp: [
    ['c', 'Monsoon fevers: dengue, malaria or viral?'],
    ['m', 'Antibiotics cure the common cold', 'Colds are viral. Antibiotics won’t help.'],
    ['t', 'An annual health check catches problems early.'],
    ['q', 'Finish the course your doctor prescribes, even when you feel better.'],
    ['c', 'Staying hydrated in Indian summers'],
  ],
};
POSTS.other = POSTS.gp;

const TAGS = { c: 'GUIDE', m: 'MYTH OR FACT', t: 'QUICK TIP', q: 'FROM THE CLINIC' };
export const BRAND_BLUE = '#0D519B';

export function rgba(hex, a) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export function isLight(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255; const g = (n >> 8) & 255; const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}

// 10-digit Indian mobile, shown as "98200 12345".
export function fmtPhone(v) {
  const d = v.replace(/\D/g, '').slice(0, 10);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

export const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// "Ananya Mehta" (no "Dr.") -> the names the flow and its posts use.
export function names(name) {
  const clean = (name || '').replace(/^\s*dr\.?\s+/i, '').trim();
  const parts = clean ? clean.split(/\s+/) : ['Your', 'Name'];
  const initials = ((parts[0] || '')[0] || '') + (parts.length > 1 ? (parts[parts.length - 1][0] || '') : '');
  return {
    clean,
    docName: `Dr. ${clean || 'Your Name'}`,
    docShort: `Dr. ${parts[parts.length - 1]}`,
    initials: initials.toUpperCase() || 'DR',
  };
}

// The brand the posts are drawn in: the chosen logo colours, else GreyMatter blue.
export function brandFrom(colours) {
  const darks = colours.filter((h) => !isLight(h));
  const lights = colours.filter((h) => isLight(h));
  return {
    P: darks[0] || BRAND_BLUE,
    S: darks[1] || (colours.length ? '#111928' : '#2A78C2'),
    L: lights[0] || '#FFFFFF',
  };
}

// What the account saves from the logo colours: the colours, and a gradient when there are
// two dark ones to make it from (carousels without a photo are drawn in it).
export function brandPreferences(current, colours) {
  const darks = colours.filter((h) => !isLight(h));
  return {
    ...(current || {}),
    brand_colors: colours,
    brand_gradient: darks.length >= 2 ? { from_color: darks[0], to_color: darks[1], angle: BRAND_GRADIENT_ANGLE } : (current?.brand_gradient || null),
  };
}

// The feed preview's posts for a specialty, coloured three ways in turn.
export function feedPosts({ specId, specLabel, docName, initials, photoUrl, logoUrl, clinicLine, colours }) {
  const { P, S, L } = brandFrom(colours);
  const posts = POSTS[specId] || POSTS.gp;
  const make = (p, v) => {
    const base = {
      tag: TAGS[p[0]], title: p[1], fact: p[2] || '', kind: p[0],
      docName, specLabel, initials, photoUrl, logoUrl, clinicLine,
    };
    if (v === 0) {
      return { ...base, bg: `linear-gradient(155deg, ${P} 0%, ${S} 100%)`, fg: '#FFFFFF', sub: 'rgba(255, 255, 255, 0.82)', tagBg: 'rgba(255, 255, 255, 0.18)', tagFg: '#FFFFFF', avBg: 'rgba(255, 255, 255, 0.24)', avFg: '#FFFFFF', line: 'rgba(255, 255, 255, 0.28)' };
    }
    if (v === 1) {
      return { ...base, bg: L, fg: '#111928', sub: '#44546A', tagBg: rgba(P, 0.12), tagFg: P, avBg: P, avFg: '#FFFFFF', line: rgba(P, 0.18) };
    }
    return { ...base, bg: '#111928', fg: '#FFFFFF', sub: 'rgba(255, 255, 255, 0.78)', tagBg: rgba(P, 0.55), tagFg: '#FFFFFF', avBg: P, avFg: '#FFFFFF', line: 'rgba(255, 255, 255, 0.2)' };
  };
  const colA = [0, 1, 2, 3, 4].map((i, k) => make(posts[i], k % 3));
  const colB = [3, 4, 0, 1, 2].map((i, k) => make(posts[i], (k + 1) % 3));
  return { colA, colB };
}

const toHex = (r, g, b) => `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`.toUpperCase();

// The logo's main colours (up to `max`), most used first: opaque pixels only, near-white
// background left out, and colours too close to one already picked skipped.
export function coloursFromImage(img, max = 3) {
  const size = 64;
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, size / Math.max(img.naturalWidth || size, img.naturalHeight || size));
  canvas.width = Math.max(1, Math.round((img.naturalWidth || size) * scale));
  canvas.height = Math.max(1, Math.round((img.naturalHeight || size) * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.imageSmoothingEnabled = false; // blended edge pixels would read as extra colours
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  let pixels;
  try {
    pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  } catch {
    return [];
  }
  const buckets = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
    if (a < 200 || (r > 240 && g > 240 && b > 240)) continue;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    bucket.n += 1; bucket.r += r; bucket.g += g; bucket.b += b;
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()].sort((x, y) => y.n - x.n)
    .map((c) => [Math.round(c.r / c.n), Math.round(c.g / c.n), Math.round(c.b / c.n)]);
  const picked = [];
  for (const c of ranked) {
    if (picked.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > 64)) picked.push(c);
    if (picked.length >= max) break;
  }
  return picked.map((c) => toHex(...c));
}

// Loads a picked image file and reads its colours.
export function coloursFromFile(file, max = 3) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve(coloursFromImage(img, max)); URL.revokeObjectURL(url); };
    img.onerror = () => { resolve([]); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

const COLOUR_NAMES = [
  ['Red', [200, 40, 40]], ['Maroon', [128, 20, 30]], ['Orange', [235, 130, 40]], ['Yellow', [240, 200, 40]],
  ['Green', [60, 150, 60]], ['Teal', [20, 130, 130]], ['Blue', [30, 90, 200]], ['Navy', [25, 45, 90]],
  ['Purple', [110, 50, 160]], ['Pink', [230, 120, 170]], ['Brown', [120, 80, 50]], ['Grey', [128, 128, 128]],
  ['Black', [20, 20, 20]], ['Cream', [245, 235, 220]], ['Blush', [245, 225, 220]],
];

// A plain name for a swatch's label ("Navy #1F3B63").
export function colourName(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  let best = COLOUR_NAMES[0];
  let dist = Infinity;
  for (const entry of COLOUR_NAMES) {
    const d = Math.hypot(entry[1][0] - c[0], entry[1][1] - c[1], entry[1][2] - c[2]);
    if (d < dist) { dist = d; best = entry; }
  }
  return best[0];
}
