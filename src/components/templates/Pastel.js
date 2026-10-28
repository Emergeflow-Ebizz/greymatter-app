import { TEMPLATES } from '../../lib/carouselTemplates';
import { Across, DoctorChip, Icon, Logo, Pic, T, cycleIcon, pad, useTemplate } from './parts';

// Pastel Panels: every slide its own pastel, joined by slanted seams, centred type, white
// cards, and a dotted line looping along the bottom of the whole carousel.
const COLOURS = TEMPLATES.pastel.base;

function Background() {
  // Each slide's colour runs a little into the next along a slanted seam.
  return (
    <Across className="tpl-bg">
      {(w) => (
        <>
          {Array.from({ length: Math.ceil(w / 540) + 1 }, (_, k) => {
            const x = k * 540;
            return <path key={k} d={`M${x - 40} 0 H${x + 600} L${x + 500} 675 H${x - 60} Z`} fill={COLOURS[k % COLOURS.length]} />;
          })}
          {[[470, 115, 70], [1000, 470, 70], [1440, 120, 70], [1910, 470, 60]].map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity=".45" />
          ))}
        </>
      )}
    </Across>
  );
}

function dotted(width, y) {
  let d = `M0 ${y}`;
  for (let x = 0; x < width; x += 270) d += ` q67 -18 135 0 t135 0`;
  return d;
}

function Chrome() {
  const { index, count } = useTemplate();
  return (
    <>
      <div className="p-top"><DoctorChip inline /></div>
      <Across height={60} top={490}>
        {(w) => (
          <>
            <path d={dotted(w, 30)} fill="none" stroke="#5B3FD9" strokeWidth="3" strokeDasharray="0.1 9" strokeLinecap="round" />
            {Array.from({ length: Math.floor(w / 540) }, (_, k) => <circle key={k} cx={(k + 1) * 540} cy="30" r="6" fill="#5B3FD9" />)}
          </>
        )}
      </Across>
      <div className="p-foot">
        <Logo className="p-logo" />
        {index === 0 && <span className="p-swipe">Swipe →</span>}
        <span className="p-page">{pad(index + 1)} / {pad(count)}</span>
      </div>
    </>
  );
}

function Cover() {
  return (
    <>
      <T path="kicker" className="p-kicker" />
      <T path="title" as="h1" className="p-title p-title-xl" />
      <T path="body" as="p" className="p-body" />
      <div className="p-pic-ring"><Pic className="p-pic-circle" /></div>
    </>
  );
}

function WhatItDoes() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="p-title" />
      <T path="body" as="p" className="p-body" />
      <div className="p-cards">
        {(fields.items || []).slice(0, 3).map((_, i) => (
          <div key={i} className="p-card">
            <span className="p-card-icon"><Icon name={cycleIcon(['bolt', 'heart', 'thermo'], i)} size={15} /></span>
            <T path={['items', i, 'title']} className="p-card-title" />
            <T path={['items', i, 'text']} className="p-card-text" />
          </div>
        ))}
      </div>
      <div className="p-fact"><Pic className="p-pic-small" /><T path="note" as="p" /></div>
    </>
  );
}

function SideBySide() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="p-title" />
      <T path="body" as="p" className="p-body" />
      <div className="p-compare">
        {(fields.items || []).slice(0, 2).map((item, i) => (
          <div key={i} className={`p-col p-col-${i}`}>
            <div className="p-col-head"><T path={['items', i, 'label']} className="p-col-label" /><T path={['items', i, 'title']} className="p-col-title" /></div>
            <ul>{(item.points || []).slice(0, 4).map((__, j) => <li key={j}><T path={['items', i, 'points', j]} /></li>)}</ul>
          </div>
        ))}
      </div>
      <T path="note" as="p" className="p-note" />
    </>
  );
}

function Takeaway() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="p-title" />
      <div className="p-quote"><span aria-hidden="true">❝</span><T path="quote" as="p" /></div>
      <div className="p-chips">
        {(fields.items || []).slice(0, 3).map((_, i) => <span key={i} className="p-chip"><Icon name="check" size={12} /><T path={['items', i, 'text']} /></span>)}
      </div>
      <T path="cta" as="p" className="p-cta" />
      <T path="note" as="p" className="p-small" />
    </>
  );
}

const SLIDES = [Cover, WhatItDoes, SideBySide, Takeaway];

export default function Pastel() {
  const { index } = useTemplate();
  const Slide = SLIDES[index] || Takeaway;
  return (
    <>
      <Background />
      <Chrome />
      <div className="p-main"><Slide /></div>
    </>
  );
}
