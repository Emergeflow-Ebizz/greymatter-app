import { useRef } from 'react';
import { CornerRow, DoctorName, Movable, T, pad, useElementColor, useFit, useTemplate } from './parts';
import '../../styles/templates/circled.css';

// Circled Tips: off-white with dark grey Playfair headlines, a hand-drawn lime ring around a
// word on the cover and around each tip's number, and a lime pill that points on.

const RING = 'M100.3 140.3C85.8 139.7 73.1 135.4 60.2 130.9C46.2 125.8 33.4 118.9 22.9 109.1C8.1 95.4 0 79.6 4.6 59.7C9.2 39.7 21.6 25.4 41.2 15.7C55.1 8.8 70.1 5.3 85.5 3.6C101.1 1.7 117.2 0 132.7 2.2C144.6 3.8 156.6 4.9 168.4 6.7C182.9 8.8 196.9 12.4 210.2 17.8C229.6 25.9 247.2 36.3 256.8 54.7C265.2 70.8 262.9 86.7 249 100.7C236.6 113.3 220.3 120.6 203.1 126.9C189.1 132 174.7 136 160 138.5C149.5 140.3 138.9 142.6 127.9 141.9C118.9 141.3 109.8 140.8 100.3 140.3Z'
  + 'M12.7 67.1C12.3 71.9 12.4 76.6 14.1 81.1C20.4 97.3 33.2 108.9 49.3 117C68.5 126.8 89.3 131.5 111.2 133C132.3 134.2 152.6 131.9 172.7 127.1C185.7 124 198.2 120.1 210.3 114.6C223 109 235.1 102.8 244 92.5C254.3 80.4 254.6 67.9 246.1 54.8C234.5 37 215.6 28 195.4 21.5C175.4 15.1 154.6 12.1 133.2 12.9C120.2 13.4 107.5 14.5 94.9 17.5C82.3 20.4 70 24.2 58.4 29.7C45.4 35.4 32.7 41.8 25.2 53.8C22.8 57.7 20.2 60.7 14.5 58.7C13.9 61.7 13.3 64 12.7 67.1Z'
  + 'M48.4 21.7C45.1 23.5 41.7 25.4 38.5 27.2C35.1 29.1 32.1 31.2 30.2 34.4C40.3 28.2 50.8 22.9 62.6 17.9C56.6 17.1 53.5 21 48.4 21.7Z';

function Ring({ id = 'ring' }) {
  const color = useElementColor(id);
  return (
    <Movable id={id} kind="shape">
      <svg className="ci-ring" viewBox="0 0 265 142" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d={RING} fill={color || 'currentColor'} fillRule="evenodd" />
      </svg>
    </Movable>
  );
}

function Pill({ down = false }) {
  return (
    <Movable id="pill" kind="shape">
      <span className={`ci-pill ${down ? 'ci-pill-down' : ''}`}>
        <svg width="11" height="18" viewBox="0 0 18.2 30.1" aria-hidden="true" focusable="false" style={down ? { transform: 'rotate(90deg)' } : undefined}>
          <path d="M3.2 0 18.2 15 3.1 30.1 0 27.1 12 15 .1 3.1Z" fill="currentColor" />
        </svg>
      </span>
    </Movable>
  );
}

// Each tip's number (a question mark on the last page) inside the ring.
function Mark({ text }) {
  return (
    <div className="ci-mark">
      <Ring id="mark-ring" />
      <Movable id="number" kind="text"><span className="ci-number">{text}</span></Movable>
    </div>
  );
}

function Cover() {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.title, fields.quote, sample.title, sample.quote, Boolean(edit)], 54, 30);
  return (
    <>
      <div ref={ref} className="ci-title-box ci-title-cover">
        <h1 className="ci-title">
          <T path="title" />{' '}
          <span className="ci-circled"><T path="quote" /><Ring /></span>
        </h1>
      </div>
      <T path="body" as="p" className="ci-sub" />
    </>
  );
}

function Tip() {
  const title = useRef(null);
  const body = useRef(null);
  const { index, fields, sample, edit } = useTemplate();
  useFit(title, [fields.title, sample.title, Boolean(edit)], 53, 32);
  useFit(body, [fields.body, sample.body, Boolean(edit)], 16.8, 12);
  return (
    <>
      <Mark text={pad(index)} />
      <div className="ci-tip">
        <div ref={title} className="ci-title-box ci-title-tip"><T path="title" as="h2" className="ci-title" /></div>
        <div ref={body} className="ci-body-box"><T path="body" as="p" className="ci-body" /></div>
      </div>
    </>
  );
}

function End() {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.title, sample.title, Boolean(edit)], 36, 24);
  return (
    <>
      <Mark text="?" />
      <div ref={ref} className="ci-title-box ci-title-end"><T path="title" as="h2" className="ci-title" /></div>
      <div className="ci-end-pill"><Pill down /></div>
    </>
  );
}

export default function Circled() {
  const { index, count } = useTemplate();
  const last = index === count - 1 && index > 0;
  return (
    <>
      <CornerRow edge="top" />
      <T path="kicker" className="ci-kicker" />
      {index === 0 && <Cover />}
      {index > 0 && !last && <Tip />}
      {last && <End />}
      <CornerRow edge="bottom" left={<DoctorName className="ci-name" />} right={last ? null : <Pill />} />
    </>
  );
}
