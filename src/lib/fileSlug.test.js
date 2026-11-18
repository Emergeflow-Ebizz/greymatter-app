import { fileSlug } from './slideExport';

describe('fileSlug', () => {
  it('keeps a Marathi name in Marathi', () => {
    expect(fileSlug('रक्तदाब मूलभूत')).toBe('रक्तदाब-मूलभूत');
  });

  it('keeps Hindi and mixed names, with digits', () => {
    expect(fileSlug('मधुमेह: 5 टिप्स')).toBe('मधुमेह-5-टिप्स');
    expect(fileSlug('BP Basics मराठी')).toBe('bp-basics-मराठी');
  });

  it('drops what file systems reject', () => {
    expect(fileSlug('Heart / Lungs: why? "now" <today>|*')).toBe('heart-lungs-why-now-today');
  });

  it('falls back when nothing usable is left', () => {
    expect(fileSlug('  ?? //  ')).toBe('project');
    expect(fileSlug('', 'carousel')).toBe('carousel');
  });

  it('caps the length without splitting a letter from its vowel sign', () => {
    const name = fileSlug('नमस्कार '.repeat(30));
    expect([...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(name)].length).toBeLessThanOrEqual(60);
    expect(name.endsWith('-')).toBe(false);
    expect(/^\p{M}/u.test(name.slice(-1)) || /\p{L}/u.test(name.slice(-1))).toBe(true);
  });
});
