import { Across, Avatar, Icon, Logo, Movable, Pic, T, cycleIcon, doctorName, doctorRole, pad, showsDoctorName, useTemplate } from './parts';

// Health Guide: warm off-white, sage green and a serif headline, with one calm wave running
// under every slide to a ring at the end.
function wave(width, y) {
  let d = `M0 ${y}`;
  for (let x = 0; x < width; x += 270) d += ` q67 -22 135 0 t135 0`;
  return d;
}

function Background() {
  const circles = [[470, 330, 90], [1010, 160, 120], [1400, 300, 110], [1940, 300, 90]];
  return <Across className="tpl-bg" el="bg-shapes" kind="shape">{(w, color) => circles.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill={color || '#E9ECE4'} />)}</Across>;
}

function Chrome() {
  const { index, count, brand, design } = useTemplate();
  const last = index === count - 1;
  return (
    <>
      <div className="g-top">
        <Movable id="tag" kind="text"><span className="g-tag">HEALTH GUIDE <b>{pad(index + 1)} / {pad(count)}</b></span></Movable>
        <Logo className="g-logo" />
      </div>
      <Across el="wave" height={80} top={492}>
        {(w, color) => (
          <>
            <path d={wave(w, 40)} fill="none" stroke={color || '#5E7F63'} strokeWidth="3" />
            <circle cx={w - 50} cy="40" r="18" fill="#F6F5F1" stroke={color || '#5E7F63'} strokeWidth="3" />
            <circle cx={w - 50} cy="40" r="11" fill="none" stroke={color || '#5E7F63'} strokeWidth="1.6" />
          </>
        )}
      </Across>
      <div className="g-foot">
        {index === 0 && <Movable id="swipe" kind="text"><span className="g-swipe">SWIPE TO READ</span></Movable>}
        {index > 0 && !last && <T path="note" className="g-footnote" />}
        {last && showsDoctorName(design) && <Movable id="reviewed" kind="block"><span className="g-reviewed">Reviewed by {doctorName(brand)}, {doctorRole(brand)} <Avatar /></span></Movable>}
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
      <Movable id="table" kind="block"><div className="g-table" role="table">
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
      </div></Movable>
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
            <Movable id={`way-icon-${i}`} kind="shape"><span className="g-way-icon"><Icon name={cycleIcon(['pencil', 'drop', 'umbrella', 'home'], i)} size={15} /></span></Movable>
            <span className="g-way-text">
              <T path={['items', i, 'title']} className="g-way-title" />
              <T path={['items', i, 'text']} className="g-way-sub" />
            </span>
            <Movable id={`way-n-${i}`} kind="text"><span className="g-way-n">{pad(i + 1)}</span></Movable>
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
      <div className="g-quote"><Icon el="quote-icon" name="shield" size={20} /><T path="quote" as="p" /></div>
      <Movable id="warn" kind="block"><div className="g-warn">
        <T path="items_label" className="g-warn-label" />
        <ul>{(fields.items || []).slice(0, 3).map((_, i) => <li key={i}><T path={['items', i, 'text']} /></li>)}</ul>
      </div></Movable>
      <T path="note" as="p" className="g-note" />
    </>
  );
}

const SLIDES = [Cover, Table, Ways, Takeaway];

export default function Guide() {
  const { layout } = useTemplate();
  const Slide = SLIDES[layout] || Takeaway;
  return (
    <>
      <Background />
      <Chrome />
      <div className="g-main"><Slide /></div>
    </>
  );
}
