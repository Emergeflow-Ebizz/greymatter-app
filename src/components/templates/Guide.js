import { Across, Avatar, Icon, Logo, Pic, T, cycleIcon, doctorName, doctorRole, pad, useTemplate } from './parts';

// Health Guide: warm off-white, sage green and a serif headline, with one calm wave running
// under every slide to a ring at the end.
function wave(width, y) {
  let d = `M0 ${y}`;
  for (let x = 0; x < width; x += 270) d += ` q67 -22 135 0 t135 0`;
  return d;
}

function Background() {
  const circles = [[470, 330, 90], [1010, 160, 120], [1400, 300, 110], [1940, 300, 90]];
  return <Across className="tpl-bg">{() => circles.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill="#E9ECE4" />)}</Across>;
}

function Chrome() {
  const { index, count, brand } = useTemplate();
  const last = index === count - 1;
  return (
    <>
      <div className="g-top">
        <span className="g-tag">HEALTH GUIDE <b>{pad(index + 1)} / {pad(count)}</b></span>
        <Logo className="g-logo" />
      </div>
      <Across height={80} top={492}>
        {(w) => (
          <>
            <path d={wave(w, 40)} fill="none" stroke="#5E7F63" strokeWidth="3" />
            <circle cx={w - 50} cy="40" r="18" fill="#F6F5F1" stroke="#5E7F63" strokeWidth="3" />
            <circle cx={w - 50} cy="40" r="11" fill="none" stroke="#5E7F63" strokeWidth="1.6" />
          </>
        )}
      </Across>
      <div className="g-foot">
        {index === 0 && <span className="g-swipe">SWIPE TO READ</span>}
        {index > 0 && !last && <T path="note" className="g-footnote" />}
        {last && <span className="g-reviewed">Reviewed by {doctorName(brand)}, {doctorRole(brand)} <Avatar /></span>}
      </div>
    </>
  );
}

function Cover() {
  return (
    <>
      <T path="kicker" className="g-pill" />
      <T path="title" as="h1" className="g-title g-title-xl" />
      <T path="body" as="p" className="g-body" />
      <div className="g-pic-box"><Pic className="g-pic-wide" /></div>
    </>
  );
}

function Table() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="g-title" />
      <T path="body" as="p" className="g-body" />
      <div className="g-table" role="table">
        <div className="g-row g-head" role="row">
          {[0, 1, 2].map((c) => <T key={c} path={['columns', c]} />)}
        </div>
        {(fields.items || []).slice(0, 5).map((_, i) => (
          <div key={i} className="g-row" role="row">
            <T path={['items', i, 'title']} className="g-cell-label" />
            <T path={['items', i, 'value']} className="g-cell-a" />
            <T path={['items', i, 'text']} />
          </div>
        ))}
      </div>
    </>
  );
}

function Ways() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="g-title" />
      <div className="g-ways">
        {(fields.items || []).slice(0, 4).map((_, i) => (
          <div key={i} className="g-way">
            <span className="g-way-icon"><Icon name={cycleIcon(['pencil', 'drop', 'umbrella', 'home'], i)} size={15} /></span>
            <span className="g-way-text">
              <T path={['items', i, 'title']} className="g-way-title" />
              <T path={['items', i, 'text']} className="g-way-sub" />
            </span>
            <span className="g-way-n">{pad(i + 1)}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Takeaway() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="title" as="h2" className="g-title" />
      <div className="g-quote"><Icon name="shield" size={20} /><T path="quote" as="p" /></div>
      <div className="g-warn">
        <T path="items_label" className="g-warn-label" />
        <ul>{(fields.items || []).slice(0, 3).map((_, i) => <li key={i}><T path={['items', i, 'text']} /></li>)}</ul>
      </div>
      <T path="note" as="p" className="g-note" />
    </>
  );
}

const SLIDES = [Cover, Table, Ways, Takeaway];

export default function Guide() {
  const { index } = useTemplate();
  const Slide = SLIDES[index] || Takeaway;
  return (
    <>
      <Background />
      <Chrome />
      <div className="g-main"><Slide /></div>
    </>
  );
}
