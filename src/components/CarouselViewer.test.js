import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { CarouselFullscreen, CarouselTrack } from './CarouselViewer';

const slide = (i) => <div data-testid={`slide-${i}`}>Slide content {i + 1}</div>;
const track = () => document.querySelector('.carousel-track');

function Harness({ count = 4 }) {
  const [index, setIndex] = useState(0);
  return <CarouselTrack count={count} index={index} onIndex={setIndex} renderSlide={slide} swipeIgnore=".no-swipe" />;
}

// jsdom has no layout (give the viewport a width to measure a swipe against) and no
// PointerEvent (without one, fireEvent drops clientX and pointerId).
class PointerEventShim extends MouseEvent {
  constructor(type, init = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
  }
}
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return 400; } });
  window.PointerEvent = PointerEventShim;
});

const swipe = (el, dx) => {
  fireEvent.pointerDown(el, { pointerId: 1, clientX: 300, button: 0 });
  fireEvent.pointerMove(el, { pointerId: 1, clientX: 300 + dx });
  fireEvent.pointerUp(el, { pointerId: 1, clientX: 300 + dx });
};

describe('CarouselTrack', () => {
  it('lays every slide on one strip and slides it to the one in view', () => {
    render(<Harness />);
    // (Hidden cells have no accessible name, so they're read straight from the DOM.)
    const cells = document.querySelectorAll('.carousel-cell');
    expect([...cells].map((c) => c.getAttribute('aria-label'))).toEqual(['Slide 1 of 4', 'Slide 2 of 4', 'Slide 3 of 4', 'Slide 4 of 4']);
    expect(track().style.transform).toBe('translateX(calc(0% + 0px))');
    expect(screen.getByRole('group', { name: 'Slide 1 of 4' })).toHaveAttribute('aria-hidden', 'false');
    expect(cells[1]).toHaveAttribute('aria-hidden', 'true');
  });

  it('follows the finger while swiping, then moves on past the threshold', () => {
    render(<Harness />);
    const viewport = screen.getByRole('group', { name: 'Carousel' });
    fireEvent.pointerDown(viewport, { pointerId: 1, clientX: 300, button: 0 });
    fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 250 });
    // Mid-swipe the strip moves with the pointer: the next slide's picture comes in beside this one.
    expect(track().style.transform).toBe('translateX(calc(0% + -50px))');
    expect(viewport).toHaveClass('dragging');
    fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 180 });
    fireEvent.pointerUp(viewport, { pointerId: 1, clientX: 180 });
    expect(track().style.transform).toBe('translateX(calc(-100% + 0px))');

    swipe(viewport, 120); // back
    expect(track().style.transform).toBe('translateX(calc(0% + 0px))');
  });

  it('snaps back on a short swipe and stops at the ends', () => {
    render(<Harness count={2} />);
    const viewport = screen.getByRole('group', { name: 'Carousel' });
    swipe(viewport, -40); // under 18% of 400px
    expect(track().style.transform).toBe('translateX(calc(0% + 0px))');
    swipe(viewport, 200); // already on the first slide
    expect(track().style.transform).toBe('translateX(calc(0% + 0px))');
    swipe(viewport, -200);
    swipe(viewport, -200); // already on the last slide
    expect(track().style.transform).toBe('translateX(calc(-100% + 0px))');
  });

  it('leaves pointers that start on an ignored element alone (the studio text box)', () => {
    render(
      <CarouselTrack count={3} index={0} onIndex={jest.fn()} swipeIgnore=".no-swipe"
        renderSlide={(i) => <div className="no-swipe">Text {i}</div>} />,
    );
    const text = screen.getByText('Text 0');
    fireEvent.pointerDown(text, { pointerId: 1, clientX: 300, button: 0 });
    fireEvent.pointerMove(text, { pointerId: 1, clientX: 100 });
    expect(track().style.transform).toBe('translateX(calc(0% + 0px))');
  });
});

describe('CarouselFullscreen', () => {
  it('opens at the slide clicked and moves with the arrows, keys and dots', () => {
    const onClose = jest.fn();
    render(<CarouselFullscreen count={4} startIndex={2} renderSlide={slide} onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'Carousel, full screen' });
    expect(screen.getByText('3 / 4')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(screen.getByText('4 / 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next slide' })).toBeDisabled();
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
    expect(screen.getByText('2 / 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Go to slide 1' }));
    expect(screen.getByText('1 / 4')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Go to slide 1' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close full screen' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
