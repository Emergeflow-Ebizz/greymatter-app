import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TEMPLATES, TEMPLATE_HEIGHT, TEMPLATE_WIDTH } from '../lib/carouselTemplates';
import { backgroundCss, backgroundStops, initialsOf, slideTextColor } from '../lib/studioDesign';
import { closingBackground, plainClosingBackground, usesTemplateLook } from '../lib/closingBackground';
import { bodyFamily, fontStack, loadFontCss } from '../lib/studioFonts';
import { specialistTitle } from '../lib/format';
import '../styles/templates.css';

// Every carousel ends on one common slide: the doctor's photo and logo, name, specialty,
// clinic, address, the clinic's reception phone and email (from the profile), and a call to action. It isn't
// stored as a slide: it's drawn from the workspace's `doctor` and the design, after the last
// slide, everywhere a carousel is shown or exported, and doesn't count toward the slide limit.
export const DEFAULT_CLOSING_CTA = 'Book your consultation today';
export const MAX_CLOSING_CTA = 120; // the backend's StudioDesign.closing_cta limit
export const closingOn = (design) => design?.closing_slide !== false;
export const closingCta = (design) => (design?.closing_cta || '').trim() || DEFAULT_CLOSING_CTA;

// Each designed template's own colours, so the closing slide reads as part of its carousel.
const TEMPLATE_PALETTE = {
  vitals: { ink: '#FFFFFF', accent: '#3BE8A0', soft: 'rgba(255, 255, 255, .08)' },
  warm: { ink: '#3B1F3A', accent: '#F0533E', soft: 'rgba(240, 83, 62, .1)' },
  guide: { ink: '#23312A', accent: '#5E7F63', soft: 'rgba(94, 127, 99, .12)' },
  pastel: { ink: '#2A1F5C', accent: '#5B3FD9', soft: 'rgba(255, 255, 255, .6)' },
  snapshot: { ink: '#FFFFFF', accent: '#C8F031', soft: 'rgba(255, 255, 255, .08)' },
  circles: { ink: '#111111', accent: '#3B71BF', soft: 'rgba(59, 113, 191, .1)' },
  mono: { ink: '#0A0A0A', accent: '#0A0A0A', soft: 'rgba(10, 10, 10, .06)' },
  violet: { ink: '#0A0A0A', accent: '#5E17EB', soft: 'rgba(94, 23, 235, .1)' },
  serif: { ink: '#000000', accent: '#8C52FF', soft: 'rgba(140, 82, 255, .08)' },
  circled: { ink: '#333333', accent: '#4E8A12', soft: 'rgba(193, 255, 114, .18)' },
  bloom: { ink: '#4A4848', accent: '#E07E3C', soft: 'rgba(207, 224, 88, .18)' },
  phone: { ink: '#0B0B0B', accent: '#0B0B0B', soft: 'rgba(11, 11, 11, .06)' },
  sunrise: { ink: '#111111', accent: '#B9870A', soft: 'rgba(234, 174, 18, .12)' },
  note: { ink: '#E5733F', accent: '#E5733F', soft: 'rgba(229, 115, 63, .1)' },
};

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) / 255 || 0)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// Background, text, accent and fonts. The background is always a gradient that carries on
// from the carousel's last slide (lib/closingBackground.js): `background`, once worked out,
// else its colours without the photo. Text keeps the template's palette on the template's own
// look, and otherwise reads on the gradient.
export function closingLook({ layout, design, kit, last = {}, background = null }) {
  const meta = layout ? TEMPLATES[layout] : null;
  const fill = background || plainClosingBackground({ layout, design, kit, index: last.index, count: last.count });
  const fonts = meta
    ? { heading: meta.fonts.heading, body: meta.fonts.body }
    : { heading: design?.font_family || 'Sora', body: bodyFamily(design?.font_family || 'Sora') };
  if (meta && usesTemplateLook({ layout, design })) {
    const p = TEMPLATE_PALETTE[layout] || TEMPLATE_PALETTE.vitals;
    return { background: backgroundCss(fill), ink: p.ink, accent: p.accent, soft: p.soft, fonts };
  }
  const safeKit = kit || { primary: '#0D519B', accent: '#78B833', ink: '#111928', surface: '#F4F6F8' };
  const look = { text_color: 'auto', ...design, background: fill };
  const ink = slideTextColor(look, safeKit, {});
  const stops = backgroundStops(fill, safeKit);
  const light = (luminance(stops[0]) + luminance(stops[1])) / 2 > 0.4;
  return {
    background: backgroundCss(fill), ink, accent: light ? safeKit.primary : safeKit.accent,
    soft: light ? 'rgba(13, 81, 155, .08)' : 'rgba(255, 255, 255, .12)', fonts,
  };
}

// The gradient behind the closing slide, worked out from the last slide (`last`: its slide,
// index, the carousel's count and its photo's URL). The photo is sampled once it loads.
export function useClosingBackground({ layout, design, kit, last = {} }) {
  const [sampled, setSampled] = useState(null);
  const photo = last.slide?.background_image;
  const key = JSON.stringify([layout, design?.background, photo, last.photoUrl, last.index, last.count]);
  useEffect(() => {
    let live = true;
    setSampled(null);
    if (photo && last.photoUrl) {
      closingBackground({ layout, design, kit, slide: last.slide, index: last.index, count: last.count, photoUrl: last.photoUrl })
        .then((g) => live && setSampled(g));
    }
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return sampled;
}

export const closingFonts = (look) => [...new Set([look.fonts.heading, look.fonts.body])];

const svg = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' };
const ICONS = {
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />,
  desk: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  pin: <><path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></>,
};

// The slide at its 540x675 design size, scaled to its box (or exactly 540px wide with
// `fixed`, for export). `doctor` is the workspace's doctor profile; `last` the carousel's
// last slide ({slide, index, count, photoUrl}), whose background it carries on from. Export
// passes `background` already worked out, so nothing is left to load.
export default function ClosingSlide({ doctor = {}, design = null, kit = null, layout = null, last = {}, background = null, fixed = false }) {
  const frame = useRef(null);
  const [width, setWidth] = useState(TEMPLATE_WIDTH);
  const [broken, setBroken] = useState({});
  const sampled = useClosingBackground({ layout, design, kit, last: background ? {} : last });
  const look = closingLook({ layout, design, kit, last, background: background || sampled });
  const fontKey = closingFonts(look).join('|');

  useEffect(() => { loadFontCss(fontKey.split('|')); }, [fontKey]);
  useEffect(() => setBroken({}), [doctor.photo_url, doctor.logo_url]);
  useLayoutEffect(() => {
    const el = frame.current;
    if (fixed || !el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || TEMPLATE_WIDTH));
    observer.observe(el);
    return () => observer.disconnect();
  }, [fixed]);

  const scale = fixed ? 1 : width / TEMPLATE_WIDTH;
  // The clinic's contact details only: the doctor's own phone never goes on a public post.
  const contacts = [
    ['phone', 'Clinic', doctor.reception_phone],
    ['mail', 'Email', doctor.reception_email],
  ].filter(([, , value]) => value);
  const style = {
    width: TEMPLATE_WIDTH, height: TEMPLATE_HEIGHT, transform: scale === 1 ? undefined : `scale(${scale})`,
    background: look.background, color: look.ink, '--closing-accent': look.accent, '--closing-soft': look.soft,
    '--closing-on-accent': luminance(look.accent) > 0.45 ? '#111928' : '#FFFFFF',
    fontFamily: fontStack(look.fonts.body), '--closing-heading': fontStack(look.fonts.heading),
  };

  return (
    <div ref={frame} className={`tpl-frame ${fixed ? 'fixed' : ''} closing-frame`} aria-label="Closing slide">
      <div className="closing" style={style}>
        <div className="closing-top">
          {doctor.logo_url && !broken.logo
            ? <img className="closing-logo" src={doctor.logo_url} alt="" onError={() => setBroken((b) => ({ ...b, logo: true }))} />
            : <span className="closing-clinic-mark">{doctor.clinic_name || ''}</span>}
        </div>
        <div className="closing-id">
          <span className="closing-photo">
            {doctor.photo_url && !broken.photo
              ? <img src={doctor.photo_url} alt="" onError={() => setBroken((b) => ({ ...b, photo: true }))} />
              : initialsOf(doctor.name || 'Dr')}
          </span>
          <div className="closing-name">{doctor.name || 'Your name'}</div>
          {doctor.specialization && <div className="closing-role">{specialistTitle(doctor.specialization)}</div>}
          {doctor.clinic_name && <div className="closing-clinic">{doctor.clinic_name}</div>}
        </div>
        <div className="closing-contacts">
          {doctor.clinic_address && (
            <div className="closing-row"><span className="closing-icon"><svg {...svg}>{ICONS.pin}</svg></span><span>{doctor.clinic_address}</span></div>
          )}
          {contacts.map(([icon, label, value]) => (
            <div key={label} className="closing-row">
              <span className="closing-icon"><svg {...svg}>{ICONS[icon]}</svg></span>
              <span><b>{label}</b> {value}</span>
            </div>
          ))}
        </div>
        <div className="closing-cta">{closingCta(design)}</div>
      </div>
    </div>
  );
}
