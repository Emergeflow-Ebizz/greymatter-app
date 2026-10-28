import { useEffect, useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from './Icons';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// A swipe past this share of the slide's width moves to the next one.
const SWIPE_SHARE = 0.18;

// The slides side by side on one strip that slides, like swiping a carousel on Instagram:
// while it moves, the next slide's half of the picture (or gradient) comes in beside this one.
// Swipe with a finger or the mouse; pointers that start inside `swipeIgnore` (the studio's
// draggable text box) are left alone.
export function CarouselTrack({ count, index, onIndex, renderSlide, swipeIgnore, label = 'Carousel' }) {
  const viewport = useRef(null);
  const [drag, setDrag] = useState(null);

  const start = (e) => {
    if (count < 2 || e.button > 0 || (swipeIgnore && e.target.closest(swipeIgnore))) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ id: e.pointerId, x: e.clientX, dx: 0 });
  };
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    let dx = e.clientX - drag.x;
    if ((index === 0 && dx > 0) || (index === count - 1 && dx < 0)) dx /= 3; // a little give at the ends
    setDrag({ ...drag, dx });
  };
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const width = viewport.current?.offsetWidth || 1;
    setDrag(null);
    if (Math.abs(drag.dx) > width * SWIPE_SHARE) onIndex(clamp(index + (drag.dx < 0 ? 1 : -1), 0, count - 1));
  };

  return (
    <div ref={viewport} className={`carousel-viewport ${drag ? 'dragging' : ''}`} role="group"
      aria-roledescription="carousel" aria-label={label}
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <div className="carousel-track" style={{ transform: `translateX(calc(${-index * 100}% + ${drag?.dx || 0}px))` }}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="carousel-cell" role="group" aria-roledescription="slide"
            aria-label={`Slide ${i + 1} of ${count}`} aria-hidden={i !== index}>
            {renderSlide(i, i === index)}
          </div>
        ))}
      </div>
    </div>
  );
}

// The finished carousel on the whole screen: swipe, the arrow keys or the arrows to move,
// Esc or the close button to leave. Asks the browser for real full screen where it can.
export function CarouselFullscreen({ count, startIndex = 0, renderSlide, onClose }) {
  const root = useRef(null);
  const [index, setIndex] = useState(clamp(startIndex, 0, Math.max(0, count - 1)));
  const go = (i) => setIndex(clamp(i, 0, count - 1));

  useEffect(() => {
    const el = root.current;
    el?.focus();
    el?.requestFullscreen?.()?.catch?.(() => {});
    return () => {
      if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
    };
  }, []);

  // In real full screen, Esc goes to the browser, not the page: leaving it closes the viewer.
  const wasFull = useRef(false);
  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenElement) wasFull.current = true;
      else if (wasFull.current) onClose();
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [onClose]);

  const onKey = (e) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowRight') go(index + 1);
    else if (e.key === 'ArrowLeft') go(index - 1);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className="carousel-fs" role="dialog" aria-modal="true" aria-label="Carousel, full screen"
      tabIndex={-1} onKeyDown={onKey}>
      <div className="carousel-fs-bar">
        <span className="carousel-fs-count">{index + 1} / {count}</span>
        <button type="button" className="carousel-fs-close" aria-label="Close full screen" onClick={onClose}>
          <CloseIcon width={18} height={18} strokeWidth={2.2} />
        </button>
      </div>
      <div className="carousel-fs-stage">
        <button type="button" className="stage-arrow prev" aria-label="Previous slide" disabled={index === 0} onClick={() => go(index - 1)}>
          <ChevronLeftIcon width={20} height={20} strokeWidth={2.2} />
        </button>
        <CarouselTrack count={count} index={index} onIndex={go} renderSlide={renderSlide} label="Carousel" />
        <button type="button" className="stage-arrow next" aria-label="Next slide" disabled={index >= count - 1} onClick={() => go(index + 1)}>
          <ChevronRightIcon width={20} height={20} strokeWidth={2.2} />
        </button>
      </div>
      <div className="carousel-dots" role="tablist" aria-label="Slides">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" role="tab" aria-selected={i === index} aria-label={`Go to slide ${i + 1}`}
            className={`carousel-dot ${i === index ? 'on' : ''}`} onClick={() => go(i)} />
        ))}
      </div>
    </div>
  );
}
