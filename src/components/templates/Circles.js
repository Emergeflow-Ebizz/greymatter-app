import { useLayoutEffect, useRef } from 'react';
import { Movable, T, useElementColor, useTemplate } from './parts';

// Calm Circles: soft grey with big sky-blue and teal circles cut by the slide edges (each
// carries on into the next slide), tall condensed headlines, a thin rule and a round arrow.

// Each slide's circles: centre, and the gradient across the part the slide shows.
const CIRCLES = [
  [{ cx: 588, cy: 330, from: '#80DFE5', to: '#5CB0D6', x1: 251, y1: 0, x2: 540, y2: 0 }],
  [
    { cx: 540, cy: 0, from: '#DFE4E5', to: '#ECEEEE', x1: 200, y1: 0, x2: 540, y2: 0, soft: true },
    { cx: 48, cy: 330, from: '#5CB0D6', to: '#3B71BF', x1: 0, y1: 0, x2: 385, y2: 0 },
  ],
  [
    { cx: 540, cy: 675, from: '#DFE4E5', to: '#ECEEEE', x1: 200, y1: 675, x2: 540, y2: 340, soft: true },
    { cx: 0, cy: 0, from: '#5BAAD4', to: '#3A6EBE', x1: 0, y1: 0, x2: 337, y2: 337 },
  ],
  [
    { cx: 540, cy: 0, from: '#DFE4E5', to: '#ECEEEE', x1: 200, y1: 0, x2: 540, y2: 0, soft: true },
    { cx: 0, cy: 675, from: '#5BAAD4', to: '#7FDDE4', x1: 0, y1: 675, x2: 337, y2: 338 },
  ],
];
const RADIUS = 337;
// Where the rule and the arrow sit: low on the cover and the third slide, high on the others.
const RULE_Y = [579, 96, 579, 96];

function Background() {
  const { index } = useTemplate();
  const color = useElementColor('bg-shapes');
  const circles = CIRCLES[index % CIRCLES.length];
  return (
    <Movable id="bg-shapes" kind="shape">
      <svg className="tpl-across tpl-bg" width="540" height="675" viewBox="0 0 540 675" style={{ left: 0, top: 0 }} aria-hidden="true" focusable="false">
        <defs>
          {circles.map((c, k) => (
            <linearGradient key={k} id={`c-grad-${index}-${k}`} gradientUnits="userSpaceOnUse" x1={c.x1} y1={c.y1} x2={c.x2} y2={c.y2}>
              <stop offset="0" stopColor={c.from} /><stop offset="1" stopColor={c.to} />
            </linearGradient>
          ))}
        </defs>
        {circles.map((c, k) => (
          <circle key={k} cx={c.cx} cy={c.cy} r={RADIUS} fill={color || `url(#c-grad-${index}-${k})`} opacity={color && c.soft ? 0.35 : 1} />
        ))}
      </svg>
    </Movable>
  );
}

function Chrome() {
  const { index } = useTemplate();
  const lineColor = useElementColor('rule');
  const y = RULE_Y[index % RULE_Y.length];
  return (
    <>
      <Movable id="rule" kind="line">
        <svg className="tpl-across c-rule" width="353" height="4" viewBox="0 0 353 4" style={{ left: 0, top: y - 2 }} aria-hidden="true" focusable="false">
          <line x1="0" y1="2" x2="353" y2="2" stroke={lineColor || 'currentColor'} strokeWidth="1.4" />
        </svg>
      </Movable>
      <Movable id="arrow" kind="shape">
        <span className="c-arrow" style={{ top: y - 43 }}>
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
            <path d="M1 20h38M20 1l19 19-19 19" />
          </svg>
        </span>
      </Movable>
    </>
  );
}

// Shrinks the box's text from `max` until its block fits the box (long words included), again
// once the web font has loaded and while it's typed into. The block is measured, not the box's
// scroll size: the condensed headline's glyphs run a little past its tight line height.
function useFit(ref, deps, max, min) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    let alive = true;
    const fit = () => {
      if (!alive) return;
      const text = box.firstElementChild;
      if (!text) return;
      let size = max;
      box.style.fontSize = `${size}px`;
      while (size > min && (text.offsetHeight > box.clientHeight + 1 || text.scrollWidth > box.clientWidth + 1)) {
        size -= 2;
        box.style.fontSize = `${size}px`;
      }
    };
    fit();
    document.fonts?.ready.then(fit);
    box.addEventListener('input', fit);
    return () => {
      alive = false;
      box.removeEventListener('input', fit);
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

function Title({ as = 'h2', className, max, min = 40 }) {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.title, sample.title, Boolean(edit)], max, min);
  return <div ref={ref} className={`c-title-box ${className}`}><T path="title" as={as} className="c-title" /></div>;
}

function Body() {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.body, sample.body, Boolean(edit)], 19, 13);
  return <div ref={ref} className="c-body-box"><T path="body" as="p" className="c-body" /></div>;
}

function Cover() {
  return (
    <>
      <T path="kicker" className="c-kicker" />
      <Title as="h1" className="c-title-cover" max={134} />
    </>
  );
}

function Tip() {
  const { index } = useTemplate();
  return (
    <div className={`c-tip c-tip-${index + 1}`}>
      <Title className="c-title-tip" max={100} />
      <Body />
    </div>
  );
}

export default function Circles() {
  const { index } = useTemplate();
  return (
    <>
      <Background />
      <Chrome />
      {index === 0 ? <Cover /> : <Tip />}
    </>
  );
}
