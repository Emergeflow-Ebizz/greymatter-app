// Renders Content Studio slides to 1080x1350 PNGs and packs them into one .zip - in the
// browser, with no extra dependency. Geometry comes from studioDesign.metrics(), the same
// numbers the on-screen canvas uses, so an export matches what the doctor approved.
import {
  DESIGN_WIDTH, EXPORT_HEIGHT, EXPORT_WIDTH, backgroundStops, continuity, cornerOrigin, metrics, overlayColor, photoStrip,
  scrimColor, slideTextColor, textBox, textWeights,
} from './studioDesign';
import { bodyFamily, ensureDesignFonts, fontStack } from './studioFonts';
import { closingCanvas, templateCanvases } from './templateExport';
import { closingOn } from '../components/ClosingSlide';

// Fetches a fresh CORS copy and draws it from a local blob, so the canvas stays exportable.
// `no-store` matters: the <img> tags on the page cache the same URL without CORS headers,
// and a CORS request answered from that cache is rejected by the browser.
async function loadImage(url) {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: 'cors', cache: 'no-store', credentials: 'omit' });
    if (!res.ok) return null;
    const local = URL.createObjectURL(await res.blob());
    const img = new Image();
    img.src = local;
    await img.decode();
    URL.revokeObjectURL(local);
    return img;
  } catch {
    return null; // logo/photo fall back to initials rather than fail the export
  }
}

function gradientFor(ctx, background, kit, w, h) {
  const [from, to] = backgroundStops(background, kit);
  if (background.kind !== 'gradient') return from;
  // CSS linear-gradient geometry: 0deg points up, and the line spans the whole box.
  const theta = (background.angle * Math.PI) / 180;
  const dx = Math.sin(theta);
  const dy = -Math.cos(theta);
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const gradient = ctx.createLinearGradient(w / 2 - dx * half, h / 2 - dy * half, w / 2 + dx * half, h / 2 + dy * half);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  return gradient;
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !line) line = candidate;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Same crop as the canvas's object-fit: cover - scaled to fill, centred.
function drawCover(ctx, img, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBadge(ctx, { corner, size, round, image, initials, m, w, h, textColor }) {
  if (corner === 'hidden') return;
  const { x, y } = cornerOrigin(corner, size, w, h, m.pad);
  ctx.save();
  if (round) {
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2 - m.ring, 0, Math.PI * 2);
  } else {
    roundRect(ctx, x, y, size, size, size * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fill();
    roundRect(ctx, x, y, size, size, size * 0.22);
  }
  ctx.clip();
  if (image) {
    if (round) ctx.drawImage(image, x, y, size, size);
    else ctx.drawImage(image, x + size * 0.12, y + size * 0.12, size * 0.76, size * 0.76);
  } else {
    if (round) {
      ctx.fillStyle = textColor === '#FFFFFF' ? '#0D519B' : textColor;
      ctx.fill();
    }
    ctx.fillStyle = round ? '#FFFFFF' : '#0D519B';
    ctx.font = `700 ${size * 0.32}px Sora, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, x + size / 2, y + size / 2);
  }
  ctx.restore();
}

// The line and rings that carry the design on across slide edges (as SlideCanvas draws them).
function drawContinuity(ctx, { index, count, w, h, m, color, accent }) {
  if (count <= 1) return;
  const c = continuity(index, count, w, h, m);
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = c.line * 1.6;
  for (const r of c.rings) {
    ctx.beginPath();
    ctx.arc(r.cx, r.cy, r.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = c.line;
  ctx.beginPath();
  ctx.moveTo(c.threadFrom, c.threadY);
  ctx.lineTo(c.threadTo, c.threadY);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(c.station, c.threadY, c.line * 2.4, 0, Math.PI * 2);
  ctx.fill();
  if (c.stop !== null) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(c.stop, c.threadY, c.line * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (c.arrow) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = c.line * 1.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(w - m.pad * 1.1, c.threadY - m.pad * 0.4);
    ctx.lineTo(w - m.pad * 0.6, c.threadY);
    ctx.lineTo(w - m.pad * 1.1, c.threadY + m.pad * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

// Draws one design element with the slide's override for it (the studio's `elements`, as
// Movable applies them on screen): moved by dx/dy percent of the canvas, scaled about its own
// centre, hidden, recoloured or re-worded. `box` is where it sits unmoved.
function drawElement(ctx, el, box, w, h, draw) {
  if (el?.hidden) return;
  ctx.save();
  if (el) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const s = el.scale ?? 1;
    ctx.translate(((el.dx || 0) / 100) * w + cx, ((el.dy || 0) / 100) * h + cy);
    ctx.scale(s, s);
    ctx.translate(-cx, -cy);
  }
  draw(el?.color || null);
  ctx.restore();
}

// One slide (or a post: a single slide over its photo) as a 1080x1350 canvas. `photo` is the
// loaded image behind it, if any; `count` is the carousel's length, as on SlideCanvas.
function drawSlide({ slide, index, count = 1, design, kit, brand, images, photo, kicker = true }) {
  const w = EXPORT_WIDTH;
  const h = EXPORT_HEIGHT;
  const m = metrics(w / DESIGN_WIDTH, design);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const color = slideTextColor(design, kit, photo ? slide : { ...slide, background_image: null });
  const elements = slide.elements || {};

  // A gradient runs across the whole carousel: draw the wide strip, shifted to this slide.
  ctx.save();
  ctx.translate(-index * w, 0);
  ctx.fillStyle = gradientFor(ctx, design.background, kit, w * count, h);
  ctx.fillRect(0, 0, w * count, h);
  ctx.restore();
  if (photo) {
    const { span, part } = photoStrip(slide.background_image);
    ctx.save();
    ctx.translate(-part * w, 0);
    drawCover(ctx, photo, w * span, h);
    ctx.restore();
    ctx.fillStyle = overlayColor(slide.background_image);
    ctx.fillRect(0, 0, w, h);
  }
  drawElement(ctx, elements.flow, { x: 0, y: 0, w, h }, w, h, (over) => drawContinuity(ctx, {
    index, count, w, h, m, color: over || color, accent: over || kit.accent,
  }));

  ctx.font = `700 ${m.kicker}px Manrope, sans-serif`;
  ctx.textBaseline = 'top';
  const kickerCorner = kicker && ['tl', 'tr'].find((c) => c !== design.logo_position && c !== design.photo_position);
  if (kickerCorner) {
    const label = elements.kicker?.text ?? (count > 1 ? `${index + 1} / ${count}` : `SLIDE ${index + 1}`);
    const kw = ctx.measureText(label).width;
    const kx = kickerCorner === 'tl' ? m.pad : w - m.pad - kw;
    const ky = m.pad + m.kicker * 0.4;
    drawElement(ctx, elements.kicker, { x: kx, y: ky, w: kw, h: m.kicker }, w, h, (over) => {
      ctx.fillStyle = over || color;
      ctx.globalAlpha = 0.75;
      ctx.textAlign = 'left';
      ctx.fillText(label, kx, ky);
    });
  }
  ctx.globalAlpha = 1;

  const box = textBox(slide.layout, w, h, m);
  const weights = textWeights(slide.text_style, design.font_family);
  const italic = weights.italic ? 'italic ' : '';
  const headingFont = `${italic}${weights.heading} ${box.heading}px ${fontStack(design.font_family)}`;
  const bodyFont = `${italic}${weights.body} ${box.body}px ${fontStack(bodyFamily(design.font_family))}`;
  ctx.font = headingFont;
  const headingLines = wrap(ctx, slide.heading, box.width);
  ctx.font = bodyFont;
  const bodyLines = slide.body ? wrap(ctx, slide.body, box.width) : [];
  if (photo) {
    // The readability panel behind the words, as .slide-text.on-photo::before draws it.
    const pad = m.pad * 0.75;
    const blockHeight = headingLines.length * box.heading * 1.15 + (bodyLines.length ? box.gap + bodyLines.length * box.body * 1.45 : 0);
    roundRect(ctx, box.left - pad, box.top - pad, box.width + pad * 2, blockHeight + pad * 2, m.pad * 0.6);
    ctx.fillStyle = scrimColor(slide.background_image);
    ctx.fill();
    ctx.fillStyle = color;
  }
  // Canvas text has no underline; draw it under each line, where the browser puts it.
  const writeLine = (line, y, size) => {
    ctx.fillText(line, box.left, y);
    if (weights.underline && line) ctx.fillRect(box.left, y + size * 0.98, ctx.measureText(line).width, Math.max(1, size / 16));
  };
  let y = box.top;
  ctx.textAlign = 'left';
  ctx.font = headingFont;
  for (const line of headingLines) {
    writeLine(line, y, box.heading);
    y += box.heading * 1.15;
  }
  if (bodyLines.length) {
    y += box.gap;
    ctx.globalAlpha = 0.9;
    ctx.font = bodyFont;
    for (const line of bodyLines) {
      writeLine(line, y, box.body);
      y += box.body * 1.45;
    }
    ctx.globalAlpha = 1;
  }

  if (design.doctor_name !== false) {
    ctx.font = `600 ${m.footer}px Manrope, sans-serif`;
    const footerLeft = ['bl'].includes(design.photo_position) ? m.pad * 1.5 + m.photo
      : ['bl'].includes(design.logo_position) ? m.pad * 1.5 + m.logo : m.pad;
    const footer = elements.footer?.text ?? brand.footer;
    const footerBottom = h - m.pad - m.photo / 2 + m.footer / 2;
    ctx.textAlign = 'left';
    drawElement(ctx, elements.footer, { x: footerLeft, y: footerBottom - m.footer, w: ctx.measureText(footer).width, h: m.footer }, w, h, (over) => {
      ctx.fillStyle = over || color;
      ctx.globalAlpha = 0.85;
      ctx.textBaseline = 'bottom';
      ctx.fillText(footer, footerLeft, footerBottom);
    });
    ctx.globalAlpha = 1;
  }

  const badgeBox = (corner, size) => ({ ...cornerOrigin(corner, size, w, h, m.pad), w: size, h: size });
  if (design.logo_position !== 'hidden') {
    drawElement(ctx, elements.logo, badgeBox(design.logo_position, m.logo), w, h, () => drawBadge(ctx, {
      corner: design.logo_position, size: m.logo, round: false, image: images.logo, initials: brand.clinicInitials, m, w, h, textColor: color,
    }));
  }
  if (design.photo_position !== 'hidden') {
    drawElement(ctx, elements.photo, badgeBox(design.photo_position, m.photo), w, h, () => drawBadge(ctx, {
      corner: design.photo_position, size: m.photo, round: true, image: images.photo, initials: brand.doctorInitials, m, w, h, textColor: color,
    }));
  }
  return canvas;
}

function canvasBytes(canvas, type = 'image/png') {
  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => (blob ? blob.arrayBuffer().then((b) => resolve(new Uint8Array(b)), reject) : reject(new Error('Could not render a slide'))),
    type, 0.92,
  ));
}

// --- Minimal ZIP writer (stored, no compression - PNGs are already compressed) -----------
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function zipFiles(files, when = new Date()) {
  const encoder = new TextEncoder();
  // Every file is dated now, in the zip's DOS format (else they unpack dated 1980).
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | Math.floor(when.getSeconds() / 2);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const { name, bytes } of files) {
    const nameBytes = encoder.encode(name);
    const crc = crc32(bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, nameBytes.length, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, bytes);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(12, time, true);
    entry.setUint16(14, date, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, bytes.length, true);
    entry.setUint32(24, bytes.length, true);
    entry.setUint16(28, nameBytes.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), nameBytes);
    offset += 30 + nameBytes.length + bytes.length;
  }
  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

// --- PDF writer (no dependency) -------------------------------------------------------------
// The carousel as one frame, the way the app shows it: a single page with the slides side
// by side (slide 1 on the left), so a panorama background runs on across them unbroken.
// PDF readers cap a page at 14400 units a side, so a long carousel's page is scaled down;
// the pictures keep their full resolution.
const MAX_PDF_SIDE = 14400;
export function pdfStripFromJpegs(jpegs, w, h) {
  const round = (n) => Math.round(n * 100) / 100;
  const scale = Math.min(1, MAX_PDF_SIDE / (w * jpegs.length));
  const pw = round(w * scale);
  const ph = round(h * scale);
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [];
  let length = 0;
  const push = (chunk) => {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (num, write) => {
    offsets[num] = length;
    push(`${num} 0 obj\n`);
    write();
    push('\nendobj\n');
  };
  // 1 catalog, 2 page tree, 3 the page, 4 its content, then one image object per slide.
  const draw = jpegs.map((_, i) => `q ${pw} 0 0 ${ph} ${round(i * pw)} 0 cm /Im${i} Do Q`).join('\n');
  const images = jpegs.map((_, i) => `/Im${i} ${5 + i} 0 R`).join(' ');
  push('%PDF-1.4\n');
  object(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  object(2, () => push('<< /Type /Pages /Count 1 /Kids [3 0 R] >>'));
  object(3, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${round(pw * jpegs.length)} ${ph}] /Resources << /XObject << ${images} >> >> /Contents 4 0 R >>`));
  object(4, () => push(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
  jpegs.forEach((jpeg, i) => object(5 + i, () => {
    push(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
    push(jpeg);
    push('\nendstream');
  }));
  const xref = length;
  const total = 5 + jpegs.length;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let n = 1; n < total; n += 1) push(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

// --- Public ---------------------------------------------------------------------------------
async function prepare(brand, design) {
  await Promise.all([ensureDesignFonts(design), ...['700 40px Sora', '700 40px Manrope', '600 40px Manrope']
    .map((f) => document.fonts?.load(f).catch(() => null))]);
  return { logo: await loadImage(brand.logoUrl), photo: await loadImage(brand.photoUrl) };
}

// Loads every background the slides use. One that won't load would silently change the
// approved look, so the export fails instead.
async function loadBackgrounds(slides, backgroundUrls) {
  const used = [...new Set(slides.map((s) => s.background_image?.image_id).filter((id) => backgroundUrls[id]))];
  const backgrounds = {};
  for (const id of used) {
    backgrounds[id] = await loadImage(backgroundUrls[id]);
    if (!backgrounds[id]) throw new Error('A background image could not be loaded. Check your connection and try again.');
  }
  return backgrounds;
}

function captionText(caption, hashtags) {
  return [caption, (hashtags || []).map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ')].filter(Boolean).join('\n\n');
}

// Every slide as a canvas, in order. A designed template's slides are drawn by the template
// itself (templateExport); `backgroundUrls` then holds its pictures too. `doctor` (the
// workspace's doctor profile) adds the closing slide after the last, unless the design
// turns it off.
async function carouselCanvases({ slides, design, kit, brand, backgroundUrls = {}, templateLayout = null, doctor = null }) {
  let canvases;
  if (templateLayout) canvases = await templateCanvases({ layout: templateLayout, slides, design, kit, brand, imageUrls: backgroundUrls });
  else {
    const images = await prepare(brand, design);
    const backgrounds = await loadBackgrounds(slides, backgroundUrls);
    canvases = slides.map((slide, i) => drawSlide({
      slide, index: i, count: slides.length, design, kit, brand, images, photo: backgrounds[slide.background_image?.image_id] || null,
    }));
  }
  if (doctor && closingOn(design)) {
    const last = slides[slides.length - 1];
    canvases.push(await closingCanvas({
      doctor, design, kit, layout: templateLayout,
      last: { slide: last, index: slides.length - 1, count: slides.length, photoUrl: backgroundUrls[last?.background_image?.image_id] || null },
    }));
  }
  return canvases;
}

// `backgroundUrls`: {image id: url} for the project's studio background photos.
export async function exportCarousel({ slides, design, kit, brand, backgroundUrls = {}, caption, hashtags, includeCaption, fileStem, templateLayout = null, doctor = null }) {
  const canvases = await carouselCanvases({ slides, design, kit, brand, backgroundUrls, templateLayout, doctor });
  const files = [];
  for (let i = 0; i < canvases.length; i += 1) {
    files.push({ name: `${fileStem}-slide-${String(i + 1).padStart(2, '0')}.png`, bytes: await canvasBytes(canvases[i]) });
  }
  if (includeCaption) files.push({ name: `${fileStem}-caption.txt`, bytes: new TextEncoder().encode(captionText(caption, hashtags)) });
  return zipFiles(files);
}

// A post's background photo with its words over it, drawn like a one-slide carousel.
export const POST_BACKGROUND = { overlay: 35, tone: 'dark', span: 1, part: 0 };
export function postSlide(post) {
  return { heading: post.heading || '', body: post.body || '', background_image: POST_BACKGROUND };
}

async function fetchBytes(url) {
  const res = await fetch(url, { mode: 'cors', cache: 'no-store', credentials: 'omit' });
  if (!res.ok) throw new Error('An image could not be downloaded. Check your connection and try again.');
  const blob = await res.blob();
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type: blob.type };
}

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const pad2 = (n) => String(n).padStart(2, '0');

// A project name as a file or folder name, in any script: "रक्तदाब मूलभूत" stays Marathi
// ("रक्तदाब-मूलभूत"), not dropped to the fallback. Letters, their vowel signs and digits are
// kept; spaces and anything a file system rejects (/ \ : * ? " < > |) become single dashes.
// Capped at 60 characters without splitting a letter from its vowel sign.
export function fileSlug(text, fallback = 'project') {
  const cleaned = String(text || '').normalize('NFC').toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  const letters = typeof Intl !== 'undefined' && Intl.Segmenter
    ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(cleaned)].map((s) => s.segment)
    : Array.from(cleaned);
  return letters.slice(0, 60).join('').replace(/-+$/, '') || fallback;
}

// "Save to device": everything the project holds, as one .zip at full resolution -
// carousel slides as PNGs (no PDF), the post as a finished PNG, the image set as
// originals, and the reel and video scripts as .txt files. No caption file and no PDF.
// Everything sits in one folder named after the project, so extracting gives that folder
// with the files straight inside it.
export async function exportProjectFiles({ fileStem, design, kit, brand, carousel, backgroundUrls = {}, post, images, scripts = {}, templateLayout = null, doctor = null }) {
  const files = [];
  if (carousel?.length) {
    const canvases = await carouselCanvases({ slides: carousel, design, kit, brand, backgroundUrls, templateLayout, doctor });
    for (let i = 0; i < canvases.length; i += 1) {
      files.push({ name: `${fileStem}/${fileStem}-slide-${pad2(i + 1)}.png`, bytes: await canvasBytes(canvases[i]) });
    }
  }
  if (post?.urls?.length) {
    const photo = await loadImage(post.urls[0]);
    if (!photo) throw new Error('The post image could not be loaded. Check your connection and try again.');
    const canvas = drawSlide({ slide: postSlide(post), index: 0, design, kit, brand, images: await prepare(brand, design), photo, kicker: false });
    files.push({ name: `${fileStem}/${fileStem}-post.png`, bytes: await canvasBytes(canvas) });
  }
  for (let i = 0; i < (images || []).length; i += 1) {
    const { bytes, type } = await fetchBytes(images[i]);
    files.push({ name: `${fileStem}/${fileStem}-image-${pad2(i + 1)}.${EXTENSIONS[type] || 'png'}`, bytes });
  }
  const encoder = new TextEncoder();
  for (const [name, beats] of Object.entries(scripts)) {
    if (!beats?.length) continue;
    files.push({ name: `${fileStem}/${fileStem}-${name}.txt`, bytes: encoder.encode(scriptText(beats)) });
  }
  if (!files.length) throw new Error('This project has nothing to save yet.');
  return zipFiles(files);
}

// A reel or video script as plain text: each beat's time and label, then its words.
export function scriptText(beats) {
  return beats.map((b) => `${b.t}  ${b.label}\n${b.text}`).join('\n\n');
}

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
