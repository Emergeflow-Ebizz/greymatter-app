// Draws a designed template's slides to canvases at 1080x1350 for export: each slide is
// rendered off screen at its 540x675 design size, then rasterised at 2x by html-to-image
// (fonts and pictures embedded). Pictures are fetched first as local blobs, so the result is
// never a tainted canvas and never misses an image the page has cached without CORS.
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { toCanvas } from 'html-to-image';
import TemplateSlide from '../components/templates/TemplateSlide';
import ClosingSlide, { closingFonts, closingLook } from '../components/ClosingSlide';
import { closingBackground } from './closingBackground';
import { TEMPLATE_HEIGHT, TEMPLATE_WIDTH, templateFonts } from './carouselTemplates';
import { fontCssHref, loadFontCss } from './studioFonts';

async function blobUrl(url) {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: 'cors', cache: 'no-store', credentials: 'omit' });
    if (!res.ok) return null;
    return URL.createObjectURL(await res.blob());
  } catch {
    return null;
  }
}

// The template's own fonts, inlined: html-to-image can't read the Google Fonts stylesheets
// the page loaded, so without this an export falls back to other fonts. Latin subsets only
// (other scripts use the system's fonts, on screen as in the export); cached per face.
const fontCss = new Map();

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function inlineFont(family) {
  const href = fontCssHref(family);
  if (!href) return '';
  const css = await (await fetch(href)).text();
  const blocks = css.split(/(?=\/\*\s*[a-z-]+\s*\*\/)/).filter((b) => /\/\*\s*latin(-ext)?\s*\*\//.test(b));
  const kept = (blocks.length ? blocks : [css]).join('\n');
  const urls = [...new Set(kept.match(/https:[^)'"]+/g) || [])];
  const inlined = await Promise.all(urls.map(async (u) => [u, await dataUrl(await (await fetch(u)).blob())]));
  return inlined.reduce((text, [u, data]) => text.split(u).join(data), kept);
}

async function embeddedFonts(families) {
  const css = await Promise.all([...new Set(families)].map((family) => {
    if (!fontCss.has(family)) fontCss.set(family, inlineFont(family).catch(() => { fontCss.delete(family); return ''; }));
    return fontCss.get(family);
  }));
  return css.join('\n');
}

async function imagesReady(node) {
  await Promise.all([...node.querySelectorAll('img')].map((img) => (img.complete ? null : img.decode().catch(() => null))));
}

// `imageUrls`: {studio image id: url} for the slides' pictures and backgrounds.
export async function templateCanvases({ layout, slides, design, kit, brand, imageUrls = {} }) {
  // The template's faces, and any the doctor picked for a text on a slide.
  const families = [...templateFonts(layout), ...slides.flatMap((s) => Object.values(s.elements || {}).map((el) => el?.font)).filter(Boolean)];
  await loadFontCss(families);
  const used = [...new Set(slides.flatMap((s) => [s.template?.image?.image_id, s.background_image?.image_id]).filter((id) => imageUrls[id]))];
  const local = {};
  for (const id of used) {
    local[id] = await blobUrl(imageUrls[id]);
    if (!local[id]) throw new Error('A picture could not be loaded. Check your connection and try again.');
  }
  const localBrand = { ...brand, logoUrl: await blobUrl(brand.logoUrl), photoUrl: await blobUrl(brand.photoUrl) };

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, { position: 'fixed', left: '-20000px', top: '0', width: `${TEMPLATE_WIDTH}px`, pointerEvents: 'none' });
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(createElement('div', null, slides.map((slide, i) => createElement(TemplateSlide, {
      key: i, layout, slide, index: i, count: slides.length, brand: localBrand, design, kit, fixed: true,
      pictureUrl: local[slide.template?.image?.image_id] || null,
      backgroundUrl: local[slide.background_image?.image_id] || null,
    })))));
    await document.fonts?.ready;
    await imagesReady(host);
    const frames = [...host.querySelectorAll('.tpl-frame')];
    const fontEmbedCSS = await embeddedFonts(families);
    const canvases = [];
    for (const frame of frames) {
      canvases.push(await toCanvas(frame, {
        width: TEMPLATE_WIDTH, height: TEMPLATE_HEIGHT, pixelRatio: 2,
        fontEmbedCSS, cacheBust: false,
      }));
    }
    return canvases;
  } finally {
    root.unmount();
    host.remove();
    Object.values(local).forEach((u) => u && URL.revokeObjectURL(u));
    [localBrand.logoUrl, localBrand.photoUrl].forEach((u) => u && URL.revokeObjectURL(u));
  }
}

// The closing slide (ClosingSlide) at 1080x1350, drawn the same way: rendered off screen at
// its design size and rasterised at 2x. `doctor` is the workspace's doctor profile; `layout`
// the carousel's template, if any, whose fonts it follows; `last` the carousel's last slide,
// whose background its gradient carries on from (worked out before drawing).
export async function closingCanvas({ doctor, design, kit, layout = null, last = {} }) {
  const background = await closingBackground({ layout, design, kit, ...last });
  const families = closingFonts(closingLook({ layout, design, kit, last, background }));
  await loadFontCss(families);
  const local = { ...doctor, photo_url: await blobUrl(doctor?.photo_url), logo_url: await blobUrl(doctor?.logo_url) };
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, { position: 'fixed', left: '-20000px', top: '0', width: `${TEMPLATE_WIDTH}px`, pointerEvents: 'none' });
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(createElement(ClosingSlide, { doctor: local, design, kit, layout, last, background, fixed: true })));
    await document.fonts?.ready;
    await imagesReady(host);
    return await toCanvas(host.querySelector('.tpl-frame'), {
      width: TEMPLATE_WIDTH, height: TEMPLATE_HEIGHT, pixelRatio: 2, fontEmbedCSS: await embeddedFonts(families), cacheBust: false,
    });
  } finally {
    root.unmount();
    host.remove();
    [local.photo_url, local.logo_url].forEach((u) => u && URL.revokeObjectURL(u));
  }
}
