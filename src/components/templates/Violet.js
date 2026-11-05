import { useRef } from 'react';
import { ClinicName, CornerRow, DoctorName, Movable, T, useElementColor, useFit, useTemplate } from './parts';
import '../../styles/templates/violet.css';

// Violet Highlight: pale grey, bold grotesque headlines that open on a violet word, a tilted
// violet sticker on the cover and the last slide, and a progress tick down the left edge.

const LAST = 6;
const STEPS = 7;

function Progress() {
  const { index, count } = useTemplate();
  const color = useElementColor('progress');
  const step = 270 / STEPS;
  // Where this slide sits in the carousel, on the bar's seven steps (any slide count).
  const at = count > 1 ? Math.round((index / (count - 1)) * (STEPS - 1)) : 0;
  return (
    <Movable id="progress" kind="shape">
      <svg className="tpl-across vi-progress" width="13" height="270" viewBox="0 0 13 270" style={{ left: 0, top: 0 }} aria-hidden="true" focusable="false">
        <rect className="vi-track" x="0" y="0" width="13" height="270" />
        <rect x="0" y={at * step} width="13" height={step} fill={color || 'currentColor'} />
      </svg>
    </Movable>
  );
}

// `quote` (the violet opening words) then `title`, fitted to the box together.
function Headline({ className = '', max, min = 28 }) {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.title, fields.quote, sample.title, sample.quote, Boolean(edit)], max, min);
  return (
    <div ref={ref} className={`vi-title-box ${className}`}>
      <h2 className="vi-title"><T path="quote" className="vi-accent" />{' '}<T path="title" /></h2>
    </div>
  );
}

function Sticker() {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.note, sample.note, Boolean(edit)], 33, 16);
  return (
    <Movable id="sticker" kind="shape">
      <div ref={ref} className="vi-sticker"><T path="note" className="vi-sticker-text" /></div>
    </Movable>
  );
}

function Body() {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.body, sample.body, Boolean(edit)], 16, 12);
  return <div ref={ref} className="vi-body-box"><T path="body" as="p" className="vi-body" /></div>;
}

function Bookmark() {
  return (
    <Movable id="bookmark" kind="shape">
      <svg className="vi-bookmark" width="25" height="33" viewBox="0 0 25 33" aria-hidden="true" focusable="false">
        <path d="M0 0h25v33l-12.5-11L0 33Z" fill="currentColor" />
      </svg>
    </Movable>
  );
}

export default function Violet() {
  const { index, layout } = useTemplate();
  const tip = index > 0 && layout < LAST;
  return (
    <>
      <Progress />
      <CornerRow edge="top" left={<DoctorName className="vi-name" />} right={<T path="kicker" className="vi-tag" />} />
      {tip ? (
        <div className="vi-tip">
          <Headline className="vi-tip-title" max={52} />
          <Body />
        </div>
      ) : (
        <div className={`vi-hero ${layout === LAST ? 'vi-end' : 'vi-cover'}`}>
          <Headline max={52} />
          <Sticker />
        </div>
      )}
      <CornerRow edge="bottom" left={<ClinicName className="vi-site" />}
        right={layout === LAST ? <Bookmark /> : <Movable id="swipe" kind="text"><span className="vi-swipe">SWIPE</span></Movable>} />
    </>
  );
}
