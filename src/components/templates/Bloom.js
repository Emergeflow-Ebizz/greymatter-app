import { useRef } from 'react';
import { CornerRow, DoctorName, Movable, T, useElementColor, useFit, useTemplate } from './parts';
import '../../styles/templates/bloom.css';

// Soft Bloom: warm light grey, an elegant serif headline with one italic phrase, a lime
// asterisk, an orange dot and a lilac flower, and small spaced capitals in a rounded outline box.

// An eight-armed asterisk with square arm ends, as one outline (100x100 box).
const ASTERISK = (() => {
  const c = 50, L = 49, w = 9, inner = w / Math.sin(Math.PI / 8);
  const pt = (r, a, s = 0) => [c + r * Math.cos(a) - s * Math.sin(a), c + r * Math.sin(a) + s * Math.cos(a)];
  const pts = [];
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4;
    pts.push(pt(L, a, -w), pt(L, a, w), pt(inner, a + Math.PI / 8));
  }
  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
})();
const PETAL = 'M50 50C38 38 37 6 50 6C63 6 62 38 50 50Z';

// Where the decorations sit: the cover, the tips, and the last tip (a little lower).
const SPOTS = {
  cover: { star: [345, 137], dot: [452, 419], flower: [38, 486] },
  tip: { star: [330, 124], dot: [440, 256], flower: [111, 313] },
  last: { star: [330, 124], dot: [443, 297], flower: [115, 355] },
};

function Decor({ spot }) {
  const star = useElementColor('star');
  const dot = useElementColor('dot');
  const flower = useElementColor('flower');
  const { star: [sx, sy], dot: [dx, dy], flower: [fx, fy] } = SPOTS[spot];
  return (
    <>
      <Movable id="star" kind="shape">
        <svg className="bl-shape" width="57" height="57" viewBox="0 0 100 100" style={{ left: sx, top: sy }} aria-hidden="true" focusable="false">
          <polygon points={ASTERISK} fill={star || '#CFE058'} stroke="#55574A" strokeWidth="1.1" strokeLinejoin="miter" />
        </svg>
      </Movable>
      <Movable id="dot" kind="shape">
        <svg className="bl-shape" width="26" height="26" viewBox="0 0 26 26" style={{ left: dx, top: dy }} aria-hidden="true" focusable="false">
          <circle cx="13" cy="13" r="12.4" fill={dot || '#E07E3C'} stroke="#3F3A36" strokeWidth=".7" />
        </svg>
      </Movable>
      <Movable id="flower" kind="shape">
        <svg className="bl-shape" width="52" height="56" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ left: fx, top: fy }} aria-hidden="true" focusable="false">
          {[0, 60, 120, 180, 240, 300].map((r) => (
            <path key={r} d={PETAL} transform={`rotate(${r} 50 50)`} fill={flower || '#DDCBDF'} stroke="#6B6470" strokeWidth="1.1" />
          ))}
        </svg>
      </Movable>
    </>
  );
}

// The headline: the plain words (`title`) and the italic words (`quote`), one fitted block.
// The cover leads with the italic words.
function Title({ cover, max, min }) {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.title, fields.quote, sample.title, Boolean(edit)], max, min);
  const plain = <T path="title" className="bl-plain" />;
  const italic = <T path="quote" as="em" className="bl-em" />;
  return (
    <div ref={ref} className={`bl-title-box ${cover ? 'bl-title-cover' : 'bl-title-tip'}`}>
      <h2 className="bl-title">{cover ? <>{italic} {plain}</> : <>{plain} {italic}</>}</h2>
    </div>
  );
}

function Body() {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.body, sample.body, Boolean(edit)], 12.5, 8.5);
  return (
    <Movable id="box" kind="shape">
      <div className="bl-box">
        <div ref={ref} className="bl-body-box"><T path="body" as="p" className="bl-body" /></div>
      </div>
    </Movable>
  );
}

function Cover() {
  return (
    <>
      <Title cover max={88} min={40} />
      <Movable id="swipe" kind="shape">
        <div className="bl-pill">
          <Movable id="swipe-text" kind="text"><span className="bl-pill-text">KEEP SWIPING</span></Movable>
          <svg width="76" height="20" viewBox="0 0 76 20" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true" focusable="false">
            <path d="M1 10h73M66 1c0 5 4 9 8 9M66 19c0-5 4-9 8-9" />
          </svg>
        </div>
      </Movable>
    </>
  );
}

export default function Bloom() {
  const { index, count } = useTemplate();
  const spot = index === 0 ? 'cover' : index === count - 1 ? 'last' : 'tip';
  return (
    <>
      <CornerRow edge="top" left={<DoctorName className="bl-name" />} />
      <Decor spot={spot} />
      {index === 0 ? <Cover /> : <><Title max={66} min={32} /><Body /></>}
      <CornerRow edge="bottom" />
    </>
  );
}
