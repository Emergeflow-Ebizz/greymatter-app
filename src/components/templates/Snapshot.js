import { Across, Avatar, Icon, Logo, Movable, Pic, T, cycleIcon, doctorName, doctorRole, pad, showsDoctorName, useTemplate } from './parts';

// Lab Snapshot: deep navy grid, lime highlights, a progress bar on top and one lime line
// climbing through the whole carousel.
const BANDS = ['#8EC0FF', '#FFCF5C', '#FF6F61'];

function climb(width) {
  // From low on the first slide to high on the last, in gentle curves.
  const points = [];
  for (let x = 0; x <= width; x += 270) points.push([x, 560 - (x / width) * 430 + (x % 540 ? -26 : 0)]);
  return points.reduce((d, [x, y], k) => (k === 0 ? `M${x} ${y}` : `${d} S${x - 120} ${y + 22} ${x} ${y}`), '');
}

function Chrome() {
  const { index, count, brand, design } = useTemplate();
  return (
    <>
      <Across className="s-line" el="climb">
        {(w, color) => (
          <>
            <path d={climb(w)} fill="none" stroke={color || '#C8F031'} strokeWidth="2.6" />
            {Array.from({ length: Math.floor(w / 540) }, (_, k) => {
              const x = (k + 1) * 540;
              return <circle key={k} cx={x} cy={560 - (x / w) * 430} r="5" fill={color || '#C8F031'} />;
            })}
          </>
        )}
      </Across>
      <Movable id="progress" kind="shape"><div className="s-progress"><i style={{ width: `${((index + 1) / count) * 100}%` }} /></div></Movable>
      <div className="s-top">
        <Logo className="s-logo" text="+ LOGO" />
        <Movable id="page" kind="text"><span className="s-page">{pad(index + 1)} / {pad(count)}</span></Movable>
      </div>
      <Movable id="doctor" kind="block"><div className="s-doctor">
        {showsDoctorName(design) && <span><b>{doctorName(brand)}</b><span>{doctorRole(brand)}</span></span>}
        <Avatar />
      </div></Movable>
    </>
  );
}

function Cover() {
  return (
    <>
      <T path="kicker" className="s-kicker" />
      <T path="title" as="h1" className="s-title s-title-xl" />
      <div className="s-cover-row">
        <div className="s-cover-text">
          <T path="body" as="p" className="s-body" />
          <Movable id="cta-pill" kind="block"><span className="s-cta"><T path="cta" /> <span aria-hidden="true">⟶</span></span></Movable>
        </div>
        <div className="s-pic-ring"><Pic className="s-pic-circle" /></div>
      </div>
    </>
  );
}

function Timeline() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="s-title" />
      <T path="body" as="p" className="s-body s-body-wide" />
      <div className="s-flow">
        <i className="s-flow-line" aria-hidden="true" />
        {(fields.flow || []).slice(0, 3).map((_, i) => (
          <div key={i} className="s-flow-step">
            <span className="s-cell" aria-hidden="true"><i /></span>
            <T path={['flow', i]} className="s-flow-label" />
          </div>
        ))}
      </div>
      <div className="s-facts">
        {(fields.items || []).slice(0, 3).map((_, i) => (
          <div key={i} className="s-fact">
            <Movable id={`fact-icon-${i}`} kind="shape"><span className="s-fact-icon"><Icon name={cycleIcon(['calendar', 'drop', 'chart'], i)} size={12} /></span></Movable>
            <T path={['items', i, 'title']} className="s-fact-title" />
            <T path={['items', i, 'text']} className="s-fact-text" />
          </div>
        ))}
      </div>
    </>
  );
}

function Scale() {
  const { fields } = useTemplate();
  const items = (fields.items || []).slice(0, 3);
  return (
    <>
      <T path="title" as="h2" className="s-title" />
      <T path="body" as="p" className="s-body s-body-wide" />
      <Movable id="scale" kind="shape"><div className="s-scale">
        {items.map((_, i) => <i key={i} style={{ background: BANDS[i] }} />)}
      </div></Movable>
      <div className="s-marks">
        {items.slice(0, -1).map((_, i) => <T key={i} path={['items', i, 'value']} className="s-mark" />)}
      </div>
      <div className="s-bands">
        {items.map((_, i) => (
          <div key={i} className="s-band">
            <span className="s-band-dot" style={{ background: BANDS[i] }} />
            <T path={['items', i, 'title']} className="s-band-title" />
            <T path={['items', i, 'text']} className="s-band-text" />
          </div>
        ))}
      </div>
      <Movable id="info" kind="block"><div className="s-info"><Icon name="info" size={13} /><T path="note" /></div></Movable>
    </>
  );
}

function Takeaway() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="s-title" />
      <div className="s-quote"><Icon el="quote-icon" name="chart" size={18} /><T path="quote" as="p" /></div>
      <div className="s-checks">
        {(fields.items || []).slice(0, 3).map((_, i) => <div key={i} className="s-check"><Icon name="check" size={13} /><T path={['items', i, 'text']} /></div>)}
      </div>
      <T path="cta" as="p" className="s-ask" />
      <T path="note" as="p" className="s-small" />
    </>
  );
}

const SLIDES = [Cover, Timeline, Scale, Takeaway];

export default function Snapshot() {
  const { layout } = useTemplate();
  const Slide = SLIDES[layout] || Takeaway;
  return (
    <>
      <Chrome />
      <div className="s-main"><Slide /></div>
    </>
  );
}
