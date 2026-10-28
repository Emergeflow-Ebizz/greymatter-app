import { useState } from 'react';
import {
  BACKGROUND_COLOURS, GRADIENT_PRESETS, MAX_BRAND_COLOURS, MAX_BRAND_GRADIENTS, PALETTES, TEXT_COLOURS, BRAND_GRADIENT_ANGLE,
  backgroundCss, brandGradient, hslToHex, hueFromPointer,
} from '../lib/studioDesign';
import '../styles/studio.css';

// Suggested brand colours: the studio's swatches plus every palette's, without repeats.
const SUGGESTED = [...new Set([
  ...Object.values(PALETTES).flatMap((p) => [p.primary, p.accent]), ...BACKGROUND_COLOURS, ...TEXT_COLOURS,
])];
const PRESETS = GRADIENT_PRESETS.filter((p) => p.background.kind === 'gradient');
const same = (a, b) => Boolean(a && b) && a.from_color === b.from_color && a.to_color === b.to_color && (a.angle ?? 160) === (b.angle ?? 160);

// The Content Studio's colour panel, for choosing brand colours once: up to 8 colours and a
// gradient (a preset, the hue wheel, or two of the colours). Carousels drawn without a
// background photo use them. `value` is {brand_colors, brand_gradient}; onChange gets the
// whole new value.
//
// With `multipleGradients` (the sign-up page) up to 6 gradients can be collected from the
// presets and the wheel, kept as `brand_gradients`; the first is the main one
// (`brand_gradient`), which carousels use.
export default function BrandColorPanel({ value, onChange, disabled = false, multipleGradients = false }) {
  const colours = value?.brand_colors || [];
  const gradient = value?.brand_gradient || null;
  const gradients = multipleGradients ? value?.brand_gradients || (gradient ? [gradient] : []) : [];
  const [hue, setHue] = useState(212);
  const [custom, setCustom] = useState('#2A78C2');
  const full = colours.length >= MAX_BRAND_COLOURS;
  const gradientsFull = gradients.length >= MAX_BRAND_GRADIENTS;

  const set = (patch) => onChange({
    brand_colors: colours, brand_gradient: gradient, ...(multipleGradients ? { brand_gradients: gradients } : {}), ...patch,
  });
  const setGradients = (list) => set({ brand_gradients: list, brand_gradient: list[0] || null });
  const hasGradient = (g) => gradients.some((x) => same(x, g));
  // Sign-up: a preset or the wheel adds a gradient (a chosen preset is taken off again).
  const addGradient = (g) => setGradients(hasGradient(g) ? gradients : [...gradients, g]);
  const pickPreset = (g) => (multipleGradients
    ? setGradients(hasGradient(g) ? gradients.filter((x) => !same(x, g)) : gradientsFull ? gradients : [...gradients, g])
    : set({ brand_gradient: g }));
  const toggle = (hex) => set({
    brand_colors: colours.includes(hex) ? colours.filter((c) => c !== hex) : full ? colours : [...colours, hex],
  });
  const asGradient = (bg) => ({ from_color: bg.from_color, to_color: bg.to_color, angle: bg.angle ?? BRAND_GRADIENT_ANGLE });
  const wheelGradient = { from_color: colours[0] || PALETTES['Navy / teal'].primary, to_color: hslToHex(hue), angle: BRAND_GRADIENT_ANGLE };
  const shown = brandGradient({ brand_colors: colours, brand_gradient: gradient });

  return (
    <div className="brand-panel" aria-disabled={disabled}>
      <span className="sub-kicker" style={{ marginTop: 0 }}>Brand colours · {colours.length} of {MAX_BRAND_COLOURS}</span>
      {colours.length > 0 ? (
        <div className="swatch-row">
          {colours.map((hex, i) => (
            <div key={hex} className="brand-chip">
              <span className="swatch wide" style={{ background: hex }} title={hex} />
              <span className="swatch-label">{i === 0 ? 'Main' : hex}</span>
              <button type="button" className="brand-chip-x" aria-label={`Remove ${hex}`} disabled={disabled} onClick={() => toggle(hex)}>×</button>
            </div>
          ))}
        </div>
      ) : (
        <p className="studio-note" style={{ marginTop: 0 }}>Pick up to 8 colours. The first one leads your designs.</p>
      )}

      <span className="sub-kicker">Add a colour</span>
      <div className="swatch-row">
        {SUGGESTED.map((hex) => (
          <button key={hex} type="button" title={hex} aria-label={`Brand colour ${hex}`} aria-pressed={colours.includes(hex)}
            className={`swatch ${colours.includes(hex) ? 'on' : ''}`} style={{ background: hex }}
            disabled={disabled || (full && !colours.includes(hex))} onClick={() => toggle(hex)} />
        ))}
      </div>
      <div className="row gap-8" style={{ marginTop: 10, alignItems: 'center' }}>
        <input type="color" className="brand-color-input" aria-label="Custom colour" value={custom} disabled={disabled}
          onChange={(e) => setCustom(e.target.value.toUpperCase())} />
        <span className="size-value">{custom}</span>
        <button type="button" className="btn btn-secondary btn-xs" disabled={disabled || full || colours.includes(custom)}
          onClick={() => toggle(custom)}>
          {full ? '8 colours chosen' : 'Add this colour'}
        </button>
      </div>

      <span className="sub-kicker">
        {multipleGradients ? `Brand gradients · ${gradients.length} of ${MAX_BRAND_GRADIENTS}` : 'Brand gradient'}
      </span>
      {multipleGradients && (gradients.length > 0 ? (
        <div className="swatch-row" style={{ marginBottom: 10 }}>
          {gradients.map((g, i) => {
            const name = `${g.from_color} to ${g.to_color}`;
            return (
              <div key={name} className="brand-chip">
                <button type="button" className={`swatch wide ${i === 0 ? 'on' : ''}`} style={{ background: backgroundCss({ kind: 'gradient', ...g }) }}
                  title={i === 0 ? 'Main gradient' : 'Make this the main gradient'} aria-label={i === 0 ? `Main gradient ${name}` : `Make ${name} the main gradient`}
                  disabled={disabled} onClick={() => i > 0 && setGradients([g, ...gradients.filter((_, j) => j !== i)])} />
                <span className="swatch-label">{i === 0 ? 'Main' : `#${i + 1}`}</span>
                <button type="button" className="brand-chip-x" aria-label={`Remove gradient ${name}`} disabled={disabled}
                  onClick={() => setGradients(gradients.filter((_, j) => j !== i))}>×</button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="studio-note" style={{ marginTop: 0 }}>
          Pick up to {MAX_BRAND_GRADIENTS} gradients from the presets or the wheel. The first one is used for carousels; tap another to make it the main one.
        </p>
      ))}
      <div className="swatch-row">
        {PRESETS.map((preset) => {
          const g = asGradient(preset.background);
          const on = multipleGradients ? hasGradient(g) : same(gradient, preset.background);
          return (
            <button key={preset.name} type="button" title={preset.name} aria-label={`Gradient ${preset.name}`} aria-pressed={on}
              className={`swatch wide ${on ? 'on' : ''}`}
              style={{ background: backgroundCss(preset.background) }} disabled={disabled || (multipleGradients && gradientsFull && !on)}
              onClick={() => pickPreset(g)} />
          );
        })}
      </div>
      <div className="hue-row" style={{ marginTop: 10 }}>
        <div className="hue-wheel" role="slider" aria-label="Gradient hue" aria-valuenow={hue} tabIndex={0} data-hue={`${hue}°`}
          onClick={(e) => setHue(hueFromPointer(e))}
          onKeyDown={(e) => { if (e.key === 'ArrowRight') setHue((h) => (h + 5) % 360); if (e.key === 'ArrowLeft') setHue((h) => (h + 355) % 360); }} />
        <div className="grow">
          <div className="hue-preview" style={{ background: backgroundCss({ kind: 'gradient', ...wheelGradient }) }} />
          {multipleGradients ? (
            <button type="button" className="btn btn-secondary btn-xs btn-block" style={{ marginTop: 8 }}
              disabled={disabled || gradientsFull || hasGradient(wheelGradient)} onClick={() => addGradient(wheelGradient)}>
              {gradientsFull ? `${MAX_BRAND_GRADIENTS} gradients chosen` : hasGradient(wheelGradient) ? 'Added' : 'Add this gradient'}
            </button>
          ) : (
            <button type="button" className="btn btn-secondary btn-xs btn-block" style={{ marginTop: 8 }} disabled={disabled}
              onClick={() => set({ brand_gradient: wheelGradient })}>
              Use this gradient
            </button>
          )}
          <p className="studio-note">
            {multipleGradients
              ? 'Click the wheel to set the hue, then add it. Move the hue and add again for more. It starts from your main colour.'
              : 'Click the wheel to set the hue. It starts from your main colour.'}
          </p>
        </div>
      </div>

      <span className="sub-kicker">Carousels without a photo</span>
      <div className="hue-preview" style={{ background: backgroundCss(shown), height: 34 }} aria-label="Your brand gradient" />
      <div className="row gap-8" style={{ marginTop: 8, justifyContent: 'space-between', alignItems: 'center' }}>
        <p className="studio-note" style={{ margin: 0 }}>
          {gradient ? (multipleGradients ? 'Your main gradient.' : 'Your chosen gradient.') : colours.length >= 2 ? 'From your first two colours.' : colours.length ? 'Your main colour into a deeper shade.' : 'Your palette, until you pick colours.'}
        </p>
        {gradient && (
          <button type="button" className="btn btn-xs btn-secondary" disabled={disabled}
            onClick={() => (multipleGradients ? setGradients([]) : set({ brand_gradient: null }))}>
            Use my colours instead
          </button>
        )}
      </div>
    </div>
  );
}
