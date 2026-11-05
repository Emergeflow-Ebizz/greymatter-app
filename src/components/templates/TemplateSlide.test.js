import { fireEvent, render, screen } from '@testing-library/react';
import TemplateSlide from './TemplateSlide';
import { TEMPLATE_KEYS, TEMPLATES, sampleSlides, setField } from '../../lib/carouselTemplates';

beforeAll(() => {
  global.ResizeObserver = class { observe() {} disconnect() {} };
});

const slideOf = (key, i) => sampleSlides(key)[i];

describe('every template draws all four slides from its fields', () => {
  it.each(TEMPLATE_KEYS)('%s', (key) => {
    for (let i = 0; i < 4; i += 1) {
      const { container, unmount } = render(<TemplateSlide layout={key} slide={slideOf(key, i)} index={i} count={4} />);
      expect(screen.getByText(TEMPLATES[key].sample[i].title)).toBeInTheDocument();
      expect(container.querySelector(`.tpl-${key}.tpl-s${i + 1}.mode-template`)).not.toBeNull();
      // A picture box only where the layout has one, with placeholder art until there's a picture.
      expect(Boolean(container.querySelector('.tpl-pic'))).toBe(Boolean(TEMPLATES[key].images[i]));
      expect(screen.queryAllByRole('textbox')).toHaveLength(0); // read-only
      unmount();
    }
  });
});

it('a longer carousel draws a slide in its stored layout, numbered by its own place', () => {
  // Slide 6 of 7 in Pastel reuses the second design (layout 1).
  const slide = { ...slideOf('pastel', 1), template: { ...slideOf('pastel', 1).template, layout: 1 } };
  const { container } = render(<TemplateSlide layout="pastel" slide={slide} index={5} count={7} />);
  expect(container.querySelector('.tpl-pastel.tpl-s2')).not.toBeNull();
  expect(screen.getByText(TEMPLATES.pastel.sample[1].title)).toBeInTheDocument();
  expect(screen.getByText('06 / 07')).toBeInTheDocument();
  expect(screen.getByLabelText('Slide 6 of 7')).toBeInTheDocument();
});

it('edits any text in place: Enter keeps it, Esc puts it back', () => {
  const onChange = jest.fn();
  const slide = slideOf('vitals', 0);
  render(<TemplateSlide layout="vitals" slide={slide} index={0} count={4} editable onChange={onChange} />);

  const title = screen.getByRole('textbox', { name: 'Edit title' });
  title.textContent = '  Your numbers,   made simple ';
  fireEvent.keyDown(title, { key: 'Enter' });
  fireEvent.blur(title);
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
    heading: 'Your numbers, made simple', template: expect.objectContaining({ title: 'Your numbers, made simple' }),
  }));

  // A list item's field, by its path.
  const reading = screen.getByRole('textbox', { name: 'Edit items 1 value' });
  reading.textContent = '120/80';
  fireEvent.blur(reading);
  expect(onChange.mock.calls[1][0].template.items[1].value).toBe('120/80');

  onChange.mockClear();
  const body = screen.getByRole('textbox', { name: 'Edit body' });
  body.textContent = 'Something else';
  fireEvent.keyDown(body, { key: 'Escape' });
  fireEvent.blur(body);
  expect(onChange).not.toHaveBeenCalled();
});

it('an empty field shows its sample as a faded hint while editing', () => {
  const slide = setField(slideOf('warm', 0), ['cta'], '');
  render(<TemplateSlide layout="warm" slide={slide} index={0} count={4} editable onChange={jest.fn()} />);
  expect(screen.getByRole('textbox', { name: 'Edit cta' })).toHaveAttribute('data-hint', 'Swipe to learn');
});

it('clicking the picture opens its menu for that slide only', () => {
  const onPicture = jest.fn();
  render(<TemplateSlide layout="vitals" slide={slideOf('vitals', 1)} index={1} count={4} editable onChange={jest.fn()}
    onPicture={onPicture} pictureUrl="/pic.png" />);
  fireEvent.click(screen.getByRole('button', { name: "Change slide 2's picture" }));
  expect(onPicture).toHaveBeenCalledWith(1);
  expect(document.querySelector('.tpl-pic-img')).toHaveAttribute('src', '/pic.png');
});

it('draws the brand colours or a background photo instead of the template look', () => {
  const brand = { background: { kind: 'gradient', from_color: '#0D519B', to_color: '#2A78C2', angle: 160 } };
  const { container, rerender } = render(<TemplateSlide layout="guide" slide={slideOf('guide', 2)} index={2} count={4} design={brand} kit={{}} />);
  const root = container.querySelector('.tpl');
  expect(root).toHaveClass('mode-brand');
  expect(root.style.backgroundSize).toBe('400% 100%'); // one gradient across all four slides
  expect(root.style.backgroundPosition).toBe('66.67% 0%'); // its stretch of the carousel-wide gradient

  const withPhoto = { ...slideOf('guide', 2), background_image: { image_id: 3, overlay: 35, tone: 'dark', span: 4, part: 2 } };
  rerender(<TemplateSlide layout="guide" slide={withPhoto} index={2} count={4} design={brand} kit={{}} backgroundUrl="/bg.png" />);
  expect(container.querySelector('.tpl')).toHaveClass('mode-photo');
  expect(container.querySelector('.tpl-photo')).toHaveStyle({ width: '400%', left: '-200%' });
});

it('shows the doctor and logo, with placeholders until they are set', () => {
  const { rerender } = render(<TemplateSlide layout="warm" slide={slideOf('warm', 0)} index={0} count={4} />);
  expect(screen.getByText('Dr. Your Name')).toBeInTheDocument();
  expect(screen.getByText('LOGO')).toBeInTheDocument();
  rerender(<TemplateSlide layout="warm" slide={slideOf('warm', 0)} index={0} count={4}
    brand={{ name: 'Dr. Kavya Rao', role: 'General Physician', logoUrl: '/logo.png' }} />);
  expect(screen.getByText('Dr. Kavya Rao')).toBeInTheDocument();
  expect(screen.queryByText('LOGO')).not.toBeInTheDocument();
});
