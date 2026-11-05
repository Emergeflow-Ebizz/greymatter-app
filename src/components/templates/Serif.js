import { useRef } from 'react';
import { ClinicName, CornerRow, DoctorName, Movable, T, useFit, useTemplate } from './parts';
import '../../styles/templates/serif.css';

// Simple Serif: off-white, a huge black serif headline, an italic line under it and small
// Poppins corner texts (name, a purple #tag, website, SWIPE). The last page ends on a bookmark.

function Title({ as = 'h2', className, max, min = 40 }) {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.title, sample.title, Boolean(edit)], max, min);
  return <div ref={ref} className={`se-title-box ${className}`}><T path="title" as={as} className="se-title" /></div>;
}

function Body() {
  const ref = useRef(null);
  const { fields, sample, edit } = useTemplate();
  useFit(ref, [fields.body, sample.body, Boolean(edit)], 23, 15);
  return <div ref={ref} className="se-body-box"><T path="body" as="p" className="se-body" /></div>;
}

function Bookmark() {
  return (
    <Movable id="bookmark" kind="shape">
      <span className="se-bookmark">
        <svg width="21" height="31" viewBox="0 0 21 31" aria-hidden="true" focusable="false"><path d="M0 0h21v31l-10.5-8L0 31Z" fill="currentColor" /></svg>
      </span>
    </Movable>
  );
}

export default function Serif() {
  const { index, count } = useTemplate();
  const last = index === count - 1 && index > 0;
  return (
    <>
      <CornerRow edge="top" left={<DoctorName className="se-name" />} right={<T path="kicker" className="se-tag" />} />
      {index === 0 && <Title as="h1" className="se-title-cover" max={118} />}
      {index > 0 && !last && (
        <div className="se-tip">
          <Title className="se-title-tip" max={100} />
          <Body />
        </div>
      )}
      {last && <Title className="se-title-end" max={100} />}
      <CornerRow edge="bottom" left={<ClinicName className="se-site" />}
        right={last ? <Bookmark /> : <Movable id="swipe" kind="text"><span className="se-swipe">SWIPE</span></Movable>} />
    </>
  );
}
