import { useRef } from 'react';
import { CornerRow, DoctorName, Movable, T, useElementColor, useFit, useTemplate } from './parts';
import '../../styles/templates/phone.css';

// Phone Frame: dusty pink with a black phone cropped by the bottom edge, tall condensed
// capitals and plain Montserrat lines on its screen, small spaced tags above it.

function Frame() {
  const color = useElementColor('phone');
  const black = color || '#0D0D0D';
  return (
    <Movable id="phone" kind="shape">
      <svg className="ph-frame" width="540" height="675" viewBox="0 0 540 675" style={{ left: 0, top: 0 }} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="ph-silver" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8E8E8E" /><stop offset=".04" stopColor="#F4F4F4" /><stop offset=".5" stopColor="#BDBDBD" />
            <stop offset=".96" stopColor="#F4F4F4" /><stop offset="1" stopColor="#8E8E8E" />
          </linearGradient>
        </defs>
        <rect x="33" y="268" width="5" height="68" rx="2" fill="url(#ph-silver)" />
        <rect x="33" y="350" width="5" height="68" rx="2" fill="url(#ph-silver)" />
        <rect x="502" y="290" width="5" height="96" rx="2" fill="url(#ph-silver)" />
        <rect x="37.5" y="96.5" width="465" height="800" rx="65.5" fill="none" stroke="#1E1E1E" strokeWidth="1" />
        <rect x="40" y="99" width="460" height="800" rx="63" fill="none" stroke="url(#ph-silver)" strokeWidth="5" />
        <rect x="53" y="112" width="434" height="800" rx="50" fill="none" stroke={black} strokeWidth="22" />
        <path d="M148 122Q156 122 156 130V140Q156 157 173 157H367Q384 157 384 140V130Q384 122 392 122Z" fill={black} />
        <rect x="241" y="135" width="58" height="7" rx="3.5" fill="#2A2A2A" />
        <circle cx="218" cy="139" r="4.5" fill="#1B2A44" stroke="#2C2C2C" strokeWidth="1.5" />
        <circle cx="322" cy="139" r="4.5" fill="#1B2A44" stroke="#2C2C2C" strokeWidth="1.5" />
      </svg>
    </Movable>
  );
}

function Arrow() {
  return (
    <Movable id="arrow" kind="shape">
      <svg className="ph-arrow" width="46" height="14" viewBox="0 0 46 14" aria-hidden="true" focusable="false">
        <path d="M0 7h34" stroke="currentColor" strokeWidth="2" /><path d="M32 0l14 7-14 7Z" fill="currentColor" />
      </svg>
    </Movable>
  );
}

function Fit({ path, as = 'h2', className, text, max, min, deps = [] }) {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields[path], sample[path], Boolean(edit), ...deps], max, min);
  return <div ref={ref} className={className}><T path={path} as={as} className={text} /></div>;
}

function List() {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  const items = (fields.items?.length ? fields.items : sample.items) || [];
  useFit(ref, [JSON.stringify(fields.items), Boolean(edit)], 15, 10);
  return (
    <div ref={ref} className="ph-list-box">
      <ul className="ph-list">
        {items.slice(0, 5).map((_, i) => <li key={i}><T path={['items', i, 'text']} /></li>)}
      </ul>
    </div>
  );
}

function Screen() {
  const { index, count, layout } = useTemplate();
  if (index === 0) {
    return (
      <div className="ph-stack ph-cover">
        <Fit path="title" as="h1" className="ph-title-box ph-title-big" text="ph-title" max={108} min={44} />
        <Movable id="dots" kind="text"><span className="ph-dots">...</span></Movable>
      </div>
    );
  }
  if (index === count - 1) {
    return (
      <div className="ph-stack ph-end">
        <Fit path="title" className="ph-title-box ph-title-end" text="ph-title" max={76} min={36} />
        <Fit path="body" as="p" className="ph-line-box" text="ph-line" max={17} min={11} />
      </div>
    );
  }
  if (layout === 1) {
    return (
      <div className="ph-stack">
        <Fit path="title" className="ph-title-box ph-title-head" text="ph-title" max={58} min={30} />
        <List />
      </div>
    );
  }
  if (layout === 2) {
    return (
      <div className="ph-stack">
        <Fit path="title" className="ph-title-box ph-title-head" text="ph-title" max={58} min={30} />
        <Fit path="body" as="p" className="ph-body-box" text="ph-body" max={15} min={10} />
      </div>
    );
  }
  return (
    <div className="ph-stack ph-reframe">
      <T path="title" as="p" className="ph-label" />
      <Fit path="quote" as="p" className="ph-said-box" text="ph-said" max={20} min={12} />
      <T path="note" as="p" className="ph-label ph-to" />
      <Fit path="body" as="p" className="ph-said-box" text="ph-said" max={20} min={12} />
    </div>
  );
}

export default function Phone() {
  const { index, count } = useTemplate();
  return (
    <>
      <Frame />
      <CornerRow edge="top" left={<T path="kicker" className="ph-tag" />} right={<DoctorName className="ph-tag" />} />
      <Screen />
      {index < count - 1 && <Arrow />}
      <CornerRow edge="bottom" className="ph-bottom" />
    </>
  );
}
