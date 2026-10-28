import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import BrandColorPanel from './BrandColorPanel';
import { brandGradient, darkerShade } from '../lib/studioDesign';

// A controlled panel, the way Register and Settings use it; `seen` records every change.
function Harness({ initial = { brand_colors: [], brand_gradient: null }, seen }) {
  const [value, setValue] = useState(initial);
  return <BrandColorPanel value={value} onChange={(next) => { seen.push(next); setValue(next); }} />;
}

const last = (seen) => seen[seen.length - 1];

describe('BrandColorPanel', () => {
  it('adds and removes brand colours, up to eight', () => {
    const seen = [];
    render(<Harness seen={seen} />);
    const suggestions = screen.getAllByRole('button', { name: /^Brand colour #/ });
    expect(suggestions.length).toBeGreaterThanOrEqual(8);

    suggestions.slice(0, 9).forEach((b) => fireEvent.click(b));
    expect(last(seen).brand_colors).toHaveLength(8);
    expect(screen.getByText('Brand colours · 8 of 8')).toBeInTheDocument();
    // A ninth suggestion is disabled once eight are chosen.
    expect(suggestions[8]).toBeDisabled();
    expect(screen.getByRole('button', { name: '8 colours chosen' })).toBeDisabled();

    const first = last(seen).brand_colors[0];
    fireEvent.click(screen.getByRole('button', { name: `Remove ${first}` }));
    expect(last(seen).brand_colors).toHaveLength(7);
    expect(last(seen).brand_colors).not.toContain(first);
  });

  it('adds a custom colour from the colour picker, once', () => {
    const seen = [];
    render(<Harness seen={seen} />);
    fireEvent.change(screen.getByLabelText('Custom colour'), { target: { value: '#ab12cd' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add this colour' }));
    expect(last(seen).brand_colors).toEqual(['#AB12CD']);
    expect(screen.getByRole('button', { name: 'Add this colour' })).toBeDisabled();
  });

  it('picks a gradient from a preset or the hue wheel, and can go back to the colours', () => {
    const seen = [];
    render(<Harness seen={seen} initial={{ brand_colors: ['#0D519B'], brand_gradient: null }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Gradient Clinic blue' }));
    expect(last(seen).brand_gradient).toEqual({ from_color: '#0D519B', to_color: '#2A78C2', angle: 160 });

    const wheel = screen.getByRole('slider', { name: 'Gradient hue' });
    fireEvent.keyDown(wheel, { key: 'ArrowRight' });
    expect(wheel).toHaveAttribute('aria-valuenow', '217');
    fireEvent.click(screen.getByRole('button', { name: 'Use this gradient' }));
    expect(last(seen).brand_gradient.from_color).toBe('#0D519B'); // starts from the main colour
    expect(last(seen).brand_gradient.to_color).toMatch(/^#[0-9A-F]{6}$/);

    fireEvent.click(screen.getByRole('button', { name: 'Use my colours instead' }));
    expect(last(seen).brand_gradient).toBeNull();
    expect(last(seen).brand_colors).toEqual(['#0D519B']);
    expect(screen.getByText('Your main colour into a deeper shade.')).toBeInTheDocument();
  });

  it('shows each chosen colour as a colour, not just its code', () => {
    const seen = [];
    render(<Harness seen={seen} initial={{ brand_colors: ['#0D519B', '#78B833'], brand_gradient: null }} />);
    // The chosen chips (the suggestions below carry the same titles).
    const chips = [...document.querySelectorAll('.brand-chip .swatch')];
    expect(chips.map((c) => c.title)).toEqual(['#0D519B', '#78B833']);
    // A colour box in a .brand-chip, which the stylesheet makes display:block so it has a size.
    expect(chips[1]).toHaveStyle({ background: '#78B833' });
  });

  it('does nothing while disabled', () => {
    const seen = [];
    render(<BrandColorPanel value={{ brand_colors: [], brand_gradient: null }} onChange={(v) => seen.push(v)} disabled />);
    screen.getAllByRole('button').forEach((b) => fireEvent.click(b));
    expect(seen).toEqual([]);
  });
});

// The same cases as test_brand_background_resolution in the backend: both must agree.
describe('brandGradient mirrors the backend', () => {
  const brand = {
    brand_colors: ['#0D519B', '#78B833'],
    brand_gradient: { from_color: '#0d519b', to_color: '#2a78c2', angle: 135 },
  };
  it.each([
    [brand, ['#0D519B', '#2A78C2', 135]],
    [{ brand_colors: ['#0D519B', '#78B833', '#FFFFFF'] }, ['#0D519B', '#78B833', 160]],
    [{ brand_colors: ['#FFFFFF'] }, ['#FFFFFF', '#A6A6A6', 160]],
    [{ palette: 'Navy / green' }, ['#0D519B', '#78B833', 160]],
    [{}, ['#0D519B', '#0E9F9A', 160]],
    [null, ['#0D519B', '#0E9F9A', 160]],
    [{ brand_colors: ['nonsense'], palette: 'Monochrome' }, ['#111928', '#667085', 160]],
    [{ brand_colors: ['nonsense'], brand_gradient: brand.brand_gradient }, ['#0D519B', '#2A78C2', 135]],
    [{ brand_colors: ['#0A0A0A'] }, ['#0A0A0A', '#070707', 160]],
    [{ brand_colors: ['#0d519b', '#0D519B'] }, ['#0D519B', '#083565', 160]],
  ])('%j', (prefs, [from, to, angle]) => {
    expect(brandGradient(prefs)).toEqual({ kind: 'gradient', from_color: from, to_color: to, angle });
  });

  it('darkens a colour the way the backend does', () => {
    expect(darkerShade('#0D519B')).toBe('#083565');
  });
});

// The sign-up page: several gradients from the presets and the wheel; the first is the main one.
function MultiHarness({ seen }) {
  const [value, setValue] = useState({ brand_colors: ['#0D519B'], brand_gradient: null, brand_gradients: [] });
  return <BrandColorPanel multipleGradients value={value} onChange={(next) => { seen.push(next); setValue(next); }} />;
}

describe('BrandColorPanel with multiple gradients (sign-up)', () => {
  it('collects gradients from the wheel and the presets', () => {
    const seen = [];
    render(<MultiHarness seen={seen} />);
    expect(screen.getByText('Brand gradients · 0 of 6')).toBeInTheDocument();

    const wheel = screen.getByRole('slider', { name: 'Gradient hue' });
    fireEvent.click(screen.getByRole('button', { name: 'Add this gradient' }));
    expect(screen.getByRole('button', { name: 'Added' })).toBeDisabled(); // the same hue twice is one gradient
    fireEvent.keyDown(wheel, { key: 'ArrowRight' });
    fireEvent.keyDown(wheel, { key: 'ArrowRight' });
    fireEvent.click(screen.getByRole('button', { name: 'Add this gradient' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gradient Clinic blue' }));

    const value = last(seen);
    expect(value.brand_gradients).toHaveLength(3);
    expect(value.brand_gradients[2]).toEqual({ from_color: '#0D519B', to_color: '#2A78C2', angle: 160 });
    expect(value.brand_gradients[0].to_color).not.toBe(value.brand_gradients[1].to_color);
    expect(value.brand_gradient).toEqual(value.brand_gradients[0]); // the first is the main one
    expect(screen.getByText('Brand gradients · 3 of 6')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gradient Clinic blue' })).toHaveAttribute('aria-pressed', 'true');

    // A chosen preset comes off again on a second click.
    fireEvent.click(screen.getByRole('button', { name: 'Gradient Clinic blue' }));
    expect(last(seen).brand_gradients).toHaveLength(2);
  });

  it('makes another gradient the main one, removes one, and stops at six', () => {
    const seen = [];
    render(<MultiHarness seen={seen} />);
    const wheel = screen.getByRole('slider', { name: 'Gradient hue' });
    for (let i = 0; i < 6; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Add this gradient' }));
      for (let k = 0; k < 8; k += 1) fireEvent.keyDown(wheel, { key: 'ArrowRight' });
    }
    expect(last(seen).brand_gradients).toHaveLength(6);
    expect(screen.getByRole('button', { name: '6 gradients chosen' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Gradient Clinic blue' })).toBeDisabled();

    const third = last(seen).brand_gradients[2];
    const name = `${third.from_color} to ${third.to_color}`;
    fireEvent.click(screen.getByRole('button', { name: `Make ${name} the main gradient` }));
    expect(last(seen).brand_gradients[0]).toEqual(third);
    expect(last(seen).brand_gradient).toEqual(third);
    expect(screen.getByRole('button', { name: `Main gradient ${name}` })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: `Remove gradient ${name}` }));
    expect(last(seen).brand_gradients).toHaveLength(5);
    expect(last(seen).brand_gradient).toEqual(last(seen).brand_gradients[0]);

    fireEvent.click(screen.getByRole('button', { name: 'Use my colours instead' }));
    expect(last(seen).brand_gradients).toEqual([]);
    expect(last(seen).brand_gradient).toBeNull();
  });

  it('keeps the single-gradient panel (Settings) as it was', () => {
    const seen = [];
    render(<Harness seen={seen} />);
    expect(screen.getByText('Brand gradient')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use this gradient' }));
    expect(last(seen)).not.toHaveProperty('brand_gradients');
  });
});
