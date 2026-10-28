import { Across, DoctorChip, Icon, Logo, Pic, T, cycleIcon, pad, useTemplate } from './parts';

// Warm Explainer: soft peach, deep plum type, coral accents and a heartbeat line along the
// bottom that beats once on every slide.
const BEAT_AT = 460; // where on each slide the line beats

function heartbeat(width, count, y) {
  let d = `M0 ${y}`;
  for (let k = 0; k < count; k += 1) {
    const x = k * 540 + BEAT_AT;
    d += ` L${x - 16} ${y} l8 -40 l10 64 l8 -38 l6 14 l4 0`;
  }
  return `${d} L${width} ${y}`;
}

function Background() {
  // Big pale circles placed across the carousel, so they spill from one slide into the next.
  const circles = [[400, 150, 130], [985, 120, 150], [1450, 560, 120], [1800, 120, 120]];
  return (
    <Across className="tpl-bg">
      {() => circles.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill="#FFDCCD" opacity=".75" />)}
    </Across>
  );
}

function Chrome() {
  const { index, count } = useTemplate();
  return (
    <>
      <div className="w-top"><DoctorChip /><Logo className="w-logo" /></div>
      <Across height={120} top={470}>
        {(w) => (
          <>
            <path d={heartbeat(w, count, 52)} fill="none" stroke="#F0533E" strokeWidth="2.4" strokeLinejoin="round" />
            <path d={`M${w - 30} 46c-6-8-18-4-14 6l14 12 14-12c4-10-8-14-14-6Z`} fill="#F0533E" />
          </>
        )}
      </Across>
      <span className="w-page">{pad(index + 1)} / {pad(count)}</span>
    </>
  );
}

function Cover() {
  return (
    <>
      <T path="title" as="h1" className="w-title w-title-xl" />
      <div className="w-cover-row">
        <div className="w-cover-text">
          <T path="body" as="p" className="w-body" />
          <span className="w-cta"><T path="cta" /> <span aria-hidden="true">→</span></span>
        </div>
        <div className="w-pic-ring"><Pic className="w-pic-circle" /></div>
      </div>
    </>
  );
}

function WhatItIs() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="w-title" />
      <T path="body" as="p" className="w-body w-body-wide" />
      <div className="w-flow">
        {(fields.flow || []).slice(0, 3).map((_, i) => (
          <div key={i} className="w-flow-step">
            <span className="w-flow-dot"><Icon name={cycleIcon(['wind', 'drop', 'face'], i)} size={22} /></span>
            <T path={['flow', i]} className="w-flow-label" />
            {i < 2 && <span className="w-flow-arrow" aria-hidden="true" />}
          </div>
        ))}
      </div>
      <T path="items_label" className="w-label" />
      <div className="w-causes">
        {(fields.items || []).slice(0, 3).map((_, i) => (
          <div key={i} className="w-cause">
            <span className="w-cause-n">{pad(i + 1)}</span>
            <T path={['items', i, 'title']} className="w-cause-title" />
            <T path={['items', i, 'text']} className="w-cause-text" />
          </div>
        ))}
      </div>
    </>
  );
}

function Signs() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="w-title" />
      <T path="body" as="p" className="w-body w-body-wide" />
      <div className="w-signs">
        {(fields.items || []).slice(0, 6).map((_, i) => (
          <div key={i} className="w-sign">
            <span className="w-sign-dot"><Icon name={cycleIcon(['bolt', 'face', 'wind', 'heart', 'info', 'thermo'], i)} size={13} /></span>
            <T path={['items', i, 'text']} />
          </div>
        ))}
      </div>
      <div className="w-tip"><span className="w-tip-tag">TIP</span><T path="note" /></div>
    </>
  );
}

function Takeaway() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="w-title" />
      <div className="w-quote">
        <span className="w-quote-mark" aria-hidden="true">“</span>
        <T path="quote" as="p" />
      </div>
      <ol className="w-points">
        {(fields.items || []).slice(0, 3).map((_, i) => (
          <li key={i}><span>{i + 1}</span><T path={['items', i, 'text']} /></li>
        ))}
      </ol>
      <T path="cta" as="p" className="w-share" />
      <T path="note" as="p" className="w-note" />
    </>
  );
}

const SLIDES = [Cover, WhatItIs, Signs, Takeaway];

export default function Warm() {
  const { index } = useTemplate();
  const Slide = SLIDES[index] || Takeaway;
  return (
    <>
      <Background />
      <Chrome />
      <div className="w-main"><Slide /></div>
    </>
  );
}
