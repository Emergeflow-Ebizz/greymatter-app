import { useRef } from 'react';
import { Across, CornerRow, DoctorName, Movable, T, pad, useElementColor, useFit, useTemplate } from './parts';
import '../../styles/templates/note.css';

// Note to Self: cream and orange slides cut by slanted bands that run on from one slide into
// the next, tall condensed serif headlines, a kicker with a long rule and a bold slide number,
// a hand-drawn ring around the cover's phrase and a round arrow button.

const W = 540;
// The orange bands in carousel px (slides side by side): over the slide 1 / 2 edge, down the
// left of slide 3, and from slide 4 on across the last page.
const bands = (width) => [
  [[501, 0], [1041, 0], [932.5, 675], [392.5, 675]],
  [[W * 2, 0], [W * 2 + 137.5, 0], [W * 2 + 28.5, 675], [W * 2, 675]],
  [[W * 3 + 501, 0], [width, 0], [width, 675], [W * 3 + 392.5, 675]],
];

function Background() {
  return (
    <Across className="tpl-bg" el="bands" kind="shape">
      {(width, color) => bands(width).map((pts) => (
        <polygon key={pts[0][0]} points={pts.map((p) => p.join(',')).join(' ')} fill={color || '#E5733F'} />
      ))}
    </Across>
  );
}

function Fit({ path, className, max, min, as = 'h2', text = 'no-title' }) {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields[path], sample[path], Boolean(edit)], max, min);
  return <div ref={ref} className={className}><T path={path} as={as} className={text} /></div>;
}

function Ring() {
  const color = useElementColor('ring');
  return (
    <Movable id="ring" kind="line">
      <svg className="no-ring" width="262" height="84" viewBox="0 0 262 84" fill="none" stroke={color || 'currentColor'}
        strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
        <path d="M78 5C132 0 212 3 244 22c22 14 14 38-30 48-56 12-152 12-196-4C-6 56 4 34 42 24c30-8 70-11 128-10" />
        <path d="M58 11c62-8 150-5 186 16 20 13 8 37-40 46-56 10-148 8-188-8C-2 55 8 39 32 30" />
      </svg>
    </Movable>
  );
}

function ArrowButton() {
  return (
    <Movable id="arrow" kind="shape">
      <svg className="no-btn" width="60" height="60" viewBox="0 0 60 60" fill="none" stroke="currentColor" strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <circle cx="30" cy="30" r="29" />
        <path d="M17 30h26M32 19l11 11-11 11" />
      </svg>
    </Movable>
  );
}

function Bookmark() {
  return (
    <Movable id="bookmark" kind="shape">
      <svg className="no-bookmark" width="60" height="66" viewBox="0 0 60 66" fill="none" stroke="currentColor" strokeWidth="4.2"
        strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M2.5 2.5h55v61L30 37 2.5 63.5Z" />
      </svg>
    </Movable>
  );
}

export default function Note() {
  const { index, count } = useTemplate();
  const cover = index === 0;
  const last = index > 0 && index === count - 1;
  return (
    <>
      <Background />
      <CornerRow edge="top" className="no-top"
        left={(
          <>
            <T path="kicker" className="no-kicker" />
            <Movable id="rule" kind="shape"><span className="no-rule" /></Movable>
          </>
        )}
        right={<Movable id="number" kind="text"><span className="no-num">{pad(index + 1)}</span></Movable>} />
      {cover && (
        <>
          <Fit path="title" as="h1" className="no-title-box no-title-cover" max={96} min={44} />
          <div className="no-cta">
            <Ring />
            <Fit path="cta" as="p" text="no-cta-text" className="no-cta-box" max={21} min={12} />
          </div>
        </>
      )}
      {!cover && !last && (
        <div className="no-tip">
          <Fit path="title" className="no-title-box no-title-tip" max={66} min={32} />
          <Fit path="body" as="p" text="no-body" className="no-body-box" max={17.5} min={12} />
        </div>
      )}
      {last && <Fit path="title" className="no-title-box no-title-end" max={64} min={30} />}
      {last ? <Bookmark /> : <ArrowButton />}
      <CornerRow edge="bottom" className="no-bottom" left={<DoctorName className="no-name" />} />
    </>
  );
}
