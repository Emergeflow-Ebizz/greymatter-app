import { useEffect, useState } from 'react';
import { TEMPLATES, TEMPLATE_KEYS, sampleSlides } from '../../lib/carouselTemplates';
import { templateCanvases } from '../../lib/templateExport';
import TemplateSlide from './TemplateSlide';

// A template's four slides side by side, as the carousel reads when swiped: with its sample
// content (the template picker) or a project's own slides.
export function TemplateStrip({ layout, slides = sampleSlides(layout), brand = {}, pictureUrls = {}, className = '', design = null, backgroundUrl = null }) {
  return (
    <div className={`tpl-strip ${className}`} style={{ gridTemplateColumns: `repeat(${slides.length}, 1fr)` }}>
      {slides.map((slide, i) => (
        <TemplateSlide key={i} layout={layout} slide={slide} index={i} count={slides.length} brand={brand} design={design}
          kit={{ primary: '#0D519B', accent: '#0E9F9A' }} backgroundUrl={backgroundUrl}
          pictureUrl={pictureUrls[slide.template?.image?.image_id] || null} />
      ))}
    </div>
  );
}

// ?look=brand / ?look=photo&photo=<url>: the gallery in the other two looks.
function galleryLook() {
  const params = new URLSearchParams(window.location.search);
  const look = params.get('look');
  if (look === 'brand') return { design: { background: { kind: 'gradient', from_color: '#0D519B', to_color: '#2A78C2', angle: 160 } } };
  if (look === 'photo') return { photo: params.get('photo') };
  return {};
}

// Development only (/dev/templates): every template with its sample content, for checking
// the designs at a glance.
// ?export=<key>: that template exported (1080x1350 PNGs), to check what a download holds.
function ExportCheck({ layout, photo }) {
  const [urls, setUrls] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const slides = sampleSlides(layout).map((slide, i) => ({ ...slide, template: { ...slide.template, image: i < 2 ? { image_id: 1 } : null } }));
    templateCanvases({ layout, slides, design: null, kit: {}, brand: {}, imageUrls: photo ? { 1: photo } : {} })
      .then((canvases) => setUrls(canvases.map((c) => [c.toDataURL('image/png'), `${c.width}x${c.height}`])))
      .catch((e) => setError(String(e)));
  }, [layout, photo]);
  return (
    <div style={{ padding: 24, background: '#2A2F3A', minHeight: '100vh' }}>
      <p id="export-status" style={{ color: '#fff', font: '13px system-ui' }}>{error || (urls ? `exported ${urls.map((u) => u[1]).join(', ')}` : 'exporting...')}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>{(urls || []).map(([u]) => <img key={u.slice(-40)} src={u} alt="" style={{ width: '100%' }} />)}</div>
    </div>
  );
}

export default function TemplateGallery() {
  const { design = null, photo = null } = galleryLook();
  const exportKey = new URLSearchParams(window.location.search).get('export');
  if (exportKey) return <ExportCheck layout={exportKey} photo={new URLSearchParams(window.location.search).get('picture')} />;
  const withPhoto = (key) => sampleSlides(key).map((slide, i) => ({ ...slide, background_image: { image_id: 1, overlay: 35, tone: 'dark', span: 4, part: i } }));
  return (
    <div style={{ padding: 24, background: '#2A2F3A', minHeight: '100vh', display: 'grid', gap: 28 }}>
      {TEMPLATE_KEYS.map((key) => (
        <section key={key} data-template={key}>
          <h2 style={{ color: '#fff', font: '600 15px system-ui', margin: '0 0 10px' }}>{TEMPLATES[key].name}</h2>
          <TemplateStrip layout={key} design={design} backgroundUrl={photo} slides={photo ? withPhoto(key) : sampleSlides(key)} />
        </section>
      ))}
    </div>
  );
}
