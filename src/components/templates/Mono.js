import { useRef } from 'react';
import { ClinicName, CornerRow, DoctorName, Movable, T, pad, useElementColor, useFit, useTemplate } from './parts';
import '../../styles/templates/mono.css';

// Mono Bold: pale grey with a faint ring in the top-left corner, big uppercase headlines that
// run from light into heavy, an italic line under each tip and a huge fading tip number.

const LAST = 6;

function Ring() {
  const color = useElementColor('ring');
  return (
    <Movable id="ring" kind="shape">
      <svg className="tpl-across tpl-bg mo-ring" width="540" height="675" viewBox="0 0 540 675" style={{ left: 0, top: 0 }} aria-hidden="true" focusable="false">
        <circle cx="104" cy="-12" r="186" fill="none" stroke={color || 'currentColor'} strokeWidth="72" />
      </svg>
    </Movable>
  );
}

function BigNumber() {
  const { index } = useTemplate();
  const color = useElementColor('number');
  return (
    <Movable id="number" kind="shape">
      <svg className="tpl-across tpl-bg mo-number" width="540" height="675" viewBox="0 0 540 675" style={{ left: 0, top: 0 }} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`mo-fade-${index}`} x1="0" y1="485" x2="0" y2="675" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={color || '#FFFFFF'} stopOpacity="1" />
            <stop offset="1" stopColor={color || '#FFFFFF'} stopOpacity=".35" />
          </linearGradient>
        </defs>
        <text x="238" y="688" fill={`url(#mo-fade-${index})`}>{pad(index)}</text>
      </svg>
    </Movable>
  );
}

// `title` (light) then `quote` (heavy), fitted to the box together.
function Headline({ className, max, min = 34 }) {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.title, fields.quote, sample.title, sample.quote, Boolean(edit)], max, min);
  return (
    <div ref={ref} className={`mo-title-box ${className}`}>
      <h2 className="mo-title"><T path="title" className="mo-light" />{' '}<T path="quote" className="mo-bold" /></h2>
    </div>
  );
}

function Body() {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.body, sample.body, Boolean(edit)], 25, 15);
  return <div ref={ref} className="mo-body-box"><T path="body" as="p" className="mo-body" /></div>;
}

function Bookmark() {
  return (
    <Movable id="bookmark" kind="shape">
      <svg className="mo-bookmark" width="20" height="28" viewBox="0 0 20 28" aria-hidden="true" focusable="false">
        <path d="M1 0h18a1 1 0 0 1 1 1v26l-10-9-10 9V1a1 1 0 0 1 1-1Z" fill="currentColor" />
      </svg>
    </Movable>
  );
}

export default function Mono() {
  const { index, layout } = useTemplate();
  const tip = index > 0 && layout < LAST;
  return (
    <>
      <Ring />
      {tip && <BigNumber />}
      <CornerRow edge="top" left={<DoctorName className="mo-name" />} right={<T path="kicker" className="mo-tag" />} />
      {index === 0 && <Headline className="mo-cover" max={76} />}
      {tip && (
        <div className="mo-tip">
          <Headline className="mo-tip-title" max={72} min={30} />
          <Body />
        </div>
      )}
      {layout === LAST && <Headline className="mo-end" max={74} />}
      <CornerRow edge="bottom" left={<ClinicName className="mo-site" />}
        right={layout === LAST ? <Bookmark /> : <Movable id="swipe" kind="text"><span className="mo-swipe">SWIPE</span></Movable>} />
    </>
  );
}
