import { Across, DoctorChip, Icon, Logo, Movable, Pic, T, cycleIcon, pad, useTemplate } from './parts';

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
    <Across className="tpl-bg" el="bg-shapes" kind="shape">
      {(w, color) => circles.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill={color || '#FFDCCD'} opacity=".75" />)}
    </Across>
  );
}

function Chrome() {
  const { index, count } = useTemplate();
  return (
    <>
      <div className="w-top"><DoctorChip /><Logo className="w-logo" /></div>
      <Across el="heartbeat" height={120} top={470}>
        {(w, color) => (
          <>
            <path d={heartbeat(w, count, 52)} fill="none" stroke={color || '#F0533E'} strokeWidth="2.4" strokeLinejoin="round" />
            <path d={`M${w - 30} 46c-6-8-18-4-14 6l14 12 14-12c4-10-8-14-14-6Z`} fill={color || '#F0533E'} />
          </>
        )}
      </Across>
      <Movable id="page" kind="text"><span className="w-page">{pad(index + 1)} / {pad(count)}</span></Movable>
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
          <Movable id="cta-pill" kind="block"><span className="w-cta"><T path="cta" /> <span aria-hidden="true">→</span></span></Movable>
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
            <Movable id={`flow-dot-${i}`} kind="shape"><span className="w-flow-dot"><Icon name={cycleIcon(['wind', 'drop', 'face'], i)} size={22} /></span></Movable>
            <T path={['flow', i]} className="w-flow-label" />
            {i < 2 && <span className="w-flow-arrow" aria-hidden="true" />}
          </div>
        ))}
      </div>
      <T path="items_label" className="w-label" />
      <div className="w-causes">
        {(fields.items || []).slice(0, 3).map((_, i) => (
          <div key={i} className="w-cause">
            <Movable id={`cause-n-${i}`} kind="text"><span className="w-cause-n">{pad(i + 1)}</span></Movable>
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
            <Movable id={`sign-dot-${i}`} kind="shape"><span className="w-sign-dot"><Icon name={cycleIcon(['bolt', 'face', 'wind', 'heart', 'info', 'thermo'], i)} size={13} /></span></Movable>
            <T path={['items', i, 'text']} />
          </div>
        ))}
      </div>
      <Movable id="tip" kind="block"><div className="w-tip"><Movable id="tip-tag" kind="text"><span className="w-tip-tag">TIP</span></Movable><T path="note" /></div></Movable>
    </>
  );
}

function Takeaway() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="w-title" />
      <div className="w-quote">
        <Movable id="quote-mark" kind="text"><span className="w-quote-mark" aria-hidden="true">“</span></Movable>
        <T path="quote" as="p" />
      </div>
      <ol className="w-points">
        {(fields.items || []).slice(0, 3).map((_, i) => (
          <li key={i}><Movable id={`point-n-${i}`} kind="text"><span>{i + 1}</span></Movable><T path={['items', i, 'text']} /></li>
        ))}
      </ol>
      <T path="cta" as="p" className="w-share" />
      <T path="note" as="p" className="w-note" />
    </>
  );
}

const SLIDES = [Cover, WhatItIs, Signs, Takeaway];

export default function Warm() {
  const { layout } = useTemplate();
  const Slide = SLIDES[layout] || Takeaway;
  return (
    <>
      <Background />
      <Chrome />
      <div className="w-main"><Slide /></div>
    </>
  );
}
