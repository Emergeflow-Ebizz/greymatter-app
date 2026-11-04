import { captionKeywords, hasSource, isEnglishKeyword, withKeywords, withSource } from './caption';

const SOURCE = 'Source: The Hindu - https://thehindu.com/bp';

it('reads and rewrites the keywords line in place', () => {
  const caption = 'Know your numbers.\n\n📍 Cardiologist in Pune | Doctor in Pune\n\nEducational only';
  expect(captionKeywords(caption)).toEqual(['Cardiologist in Pune', 'Doctor in Pune']);
  expect(withKeywords(caption, ['Cardiologist in Pune'])).toBe('Know your numbers.\n\n📍 Cardiologist in Pune\n\nEducational only');
  expect(withKeywords(caption, [])).toBe('Know your numbers.\n\nEducational only');
});

it('adds a keywords line at the end when there is none', () => {
  expect(withKeywords('रक्तदाब जाणून घ्या', ['Cardiologist in Pune'])).toBe('रक्तदाब जाणून घ्या\n\n📍 Cardiologist in Pune');
  expect(withKeywords('Caption', [])).toBe('Caption');
  expect(captionKeywords('Caption')).toEqual([]);
});

it('keywords are English only', () => {
  expect(isEnglishKeyword('Skin clinic in Pune')).toBe(true);
  expect(isEnglishKeyword('Dr. Rao (Heart) Clinic, Baner')).toBe(true);
  expect(isEnglishKeyword('पुणे डॉक्टर')).toBe(false);
  expect(isEnglishKeyword('')).toBe(false);
});

it('turns the source line on and off', () => {
  const on = `Caption\n\n${SOURCE}\nEducational only`;
  expect(hasSource(on, SOURCE)).toBe(true);
  expect(withSource(on, SOURCE, false)).toBe('Caption\n\nEducational only');
  expect(withSource('Caption', SOURCE, true)).toBe(`Caption\n\n${SOURCE}`);
  expect(withSource(on, SOURCE, true)).toBe(on);
  expect(withSource('Caption', null, true)).toBe('Caption');
});
