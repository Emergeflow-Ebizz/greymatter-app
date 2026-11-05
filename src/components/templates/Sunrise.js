import { useRef } from 'react';
import { Across, CornerRow, DoctorName, Movable, T, pad, useElementColor, useFit, useTemplate } from './parts';
import '../../styles/templates/sunrise.css';

// Golden Principle: warm cream with a golden sun in thin double rings that moves around the
// carousel (crossing from one slide into the next), classic serif headlines, a long thin arrow
// running on into the next slide, and a ruled footer band with an asterisk and the slide number.

const W = 540;
// Global x (slides side by side), y, and the sun's radius then its two rings.
const SUNS = [
  { x: 270, y: -60, r: [185, 204, 223] },
  { x: W * 2, y: -8, r: [184, 203, 222] },
  { x: W * 4, y: 236, r: [101, 112, 125] },
];
// The arrows start near the right of these slides and end in the next one.
const ARROWS = [0, 1, 2];
const ARROW_Y = 313;
// Content slides whose kicker sits top right (the sun takes the left corner).
const KICKER_RIGHT = [2];

function Background() {
  return (
    <Across className="tpl-bg" el="sun" kind="shape">
      {(width, color) => SUNS.map(({ x, y, r }) => (
        <g key={x}>
          <circle cx={x} cy={y} r={r[0]} fill={color || '#EAAE12'} />
          <circle cx={x} cy={y} r={r[1]} fill="none" stroke="#141414" strokeWidth="0.7" />
          <circle cx={x} cy={y} r={r[2]} fill="none" stroke="#141414" strokeWidth="0.7" />
        </g>
      ))}
    </Across>
  );
}

function Arrows() {
  const { count } = useTemplate();
  return (
    <Across className="su-arrow" el="arrow">
      {(width, color) => ARROWS.filter((k) => k + 1 < count).map((k) => {
        const end = (k + 1) * W + 79;
        return (
          <g key={k} fill="none" stroke={color || 'currentColor'} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <path d={`M${k * W + 460} ${ARROW_Y}H${end}`} />
            <path d={`M${end - 4} ${ARROW_Y - 4}l4 4-4 4`} />
          </g>
        );
      })}
    </Across>
  );
}

function Band() {
  const color = useElementColor('band');
  return (
    <Movable id="band" kind="line">
      <svg className="su-band" width="540" height="137" viewBox="0 0 540 137" aria-hidden="true" focusable="false">
        <path d="M0 0.5H540M355 0.5V137" fill="none" stroke={color || 'currentColor'} strokeWidth="0.8" />
      </svg>
    </Movable>
  );
}

function Asterisk() {
  return (
    <Movable id="asterisk" kind="shape">
      <svg className="su-star" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" focusable="false">
        <path d="M20 1v38M1 20h38M6.6 6.6l26.8 26.8M33.4 6.6 6.6 33.4" />
      </svg>
    </Movable>
  );
}

function Bookmark() {
  return (
    <Movable id="bookmark" kind="shape">
      <svg className="su-bookmark" width="46" height="55" viewBox="0 0 46 55" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false">
        <path d="M1 1h44v53L23 31 1 54Z" />
      </svg>
    </Movable>
  );
}

function Kicker() {
  return (
    <span className="su-kicker-wrap">
      <T path="kicker" className="su-kicker" />
      <Movable id="kicker-rule" kind="shape"><span className="su-kicker-rule" /></Movable>
    </span>
  );
}

function Fit({ path, className, max, min, as = 'h2', text = 'su-title' }) {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields[path], sample[path], Boolean(edit)], max, min);
  return <div ref={ref} className={className}><T path={path} as={as} className={text} /></div>;
}

// The ruled band: asterisk and the cover's tagline or the doctor's name, then the slide
// number (a bookmark on the last page). The doctor's badges join either cell.
function Footer({ cover, last }) {
  const { index } = useTemplate();
  return (
    <>
      <Band />
      <CornerRow edge="bottom"
        left={(
          <>
            <Asterisk />
            <span className="su-foot-text">
              {cover && <T path="note" className="su-note" />}
              <DoctorName className={cover ? 'su-name su-name-small' : 'su-name'} />
            </span>
          </>
        )}
        right={last ? <Bookmark /> : <Movable id="number" kind="text"><span className="su-num">{pad(index + 1)}</span></Movable>} />
    </>
  );
}

export default function Sunrise() {
  const { index, count, layout } = useTemplate();
  const cover = index === 0;
  const last = index > 0 && index === count - 1;
  const right = KICKER_RIGHT.includes(layout);
  return (
    <>
      <Background />
      <Arrows />
      <CornerRow edge="top" left={!cover && !right ? <Kicker /> : null} right={!cover && right ? <Kicker /> : null} />
      {cover && (
        <>
          <div className="su-kicker-cover"><Kicker /></div>
          <Fit path="title" as="h1" className="su-title-box su-title-cover" max={68} min={34} />
        </>
      )}
      {!cover && !last && (
        <div className="su-tip">
          <Fit path="title" className="su-title-box su-title-tip" max={62} min={30} />
          <Fit path="body" as="p" text="su-body" className="su-body-box" max={17} min={12} />
        </div>
      )}
      {last && <Fit path="title" className="su-title-box su-title-end" max={52} min={26} />}
      <Footer cover={cover} last={last} />
    </>
  );
}
