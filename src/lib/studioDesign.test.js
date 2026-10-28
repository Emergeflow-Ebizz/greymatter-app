import {
  DEFAULT_DESIGN, INK, MIN_CONTRAST, brandKit, chosenColours, continuity, contrastRatio, metrics, photoStrip, slideTextColor, textColorAdjusted,
} from './studioDesign';
import { pdfStripFromJpegs } from './slideExport';

const kit = brandKit(null);
const design = (patch) => ({ ...DEFAULT_DESIGN, ...patch });

describe('text colour always contrasts with its background', () => {
  it('keeps a chosen colour that reads clearly', () => {
    const d = design({ background: { kind: 'solid', color: '#FFFFFF' }, text_color: '#0D519B' });
    expect(slideTextColor(d, kit, {})).toBe('#0D519B');
    expect(textColorAdjusted(d, kit, {})).toBe(false);
  });

  it('swaps a colour of the same shade as the background for a readable one', () => {
    const d = design({ background: { kind: 'solid', color: '#0D519B' }, text_color: '#111928' });
    const color = slideTextColor(d, kit, {});
    expect(color).toBe('#FFFFFF');
    expect(contrastRatio(color, '#0D519B')).toBeGreaterThanOrEqual(MIN_CONTRAST);
    expect(textColorAdjusted(d, kit, {})).toBe(true);
  });

  it('uses white on a dark photo panel and ink on a light one', () => {
    const d = design({ text_color: '#111928' });
    expect(slideTextColor(d, kit, { background_image: { image_id: 1, tone: 'dark' } })).toBe('#FFFFFF');
    expect(slideTextColor(design({}), kit, { background_image: { image_id: 1, tone: 'light' } })).toBe(INK);
  });

  it('picks whichever of white or ink reads on every stop of a gradient', () => {
    const d = design({ background: { kind: 'gradient', from_color: '#F1F8E7', to_color: '#EAF2FB', angle: 160 } });
    expect(slideTextColor(d, kit, {})).toBe(INK);
  });
});

describe('a carousel reads as one design', () => {
  const w = 400;
  const h = 500;
  const m = metrics(1, DEFAULT_DESIGN);

  it('shares each ring between the two slides of its seam', () => {
    const first = continuity(0, 3, w, h, m);
    const second = continuity(1, 3, w, h, m);
    const seamOnFirst = first.rings.find((r) => r.cx === w);
    const seamOnSecond = second.rings.find((r) => r.cx === 0);
    expect(seamOnSecond).toEqual({ ...seamOnFirst, cx: 0 });
  });

  it('runs the line edge to edge, starting on the first slide and stopping on the last', () => {
    expect(continuity(0, 3, w, h, m)).toMatchObject({ threadFrom: m.pad, threadTo: w, arrow: true, stop: null });
    expect(continuity(1, 3, w, h, m)).toMatchObject({ threadFrom: 0, threadTo: w, arrow: true });
    expect(continuity(2, 3, w, h, m)).toMatchObject({ threadFrom: 0, threadTo: w / 2, arrow: false, stop: w / 2 });
  });

  it('reads a panorama part safely', () => {
    expect(photoStrip({ span: 4, part: 2 })).toEqual({ span: 4, part: 2 });
    expect(photoStrip({ image_id: 1 })).toEqual({ span: 1, part: 0 });
    expect(photoStrip({ span: 2, part: 5 })).toEqual({ span: 2, part: 1 });
  });
});

describe('the carousel PDF', () => {
  it('is one page with the slides side by side, and a cross-reference table that points at each object', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const blob = pdfStripFromJpegs([jpeg, jpeg], 1080, 1350);
    // jsdom's Blob has no arrayBuffer(); a FileReader reads it the same way.
    const text = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsBinaryString(blob);
    });
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Type /Pages /Count 1 /Kids [3 0 R]');
    expect(text).toContain('/MediaBox [0 0 2160 1350]');
    expect(text).toContain('q 1080 0 0 1350 0 0 cm /Im0 Do Q');
    expect(text).toContain('q 1080 0 0 1350 1080 0 cm /Im1 Do Q');
    const xref = Number(text.match(/startxref\n(\d+)/)[1]);
    expect(text.slice(xref, xref + 4)).toBe('xref');
    const offsets = [...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((match) => Number(match[1]));
    expect(offsets).toHaveLength(6);
    offsets.forEach((offset, i) => expect(text.slice(offset, offset + 8)).toBe(`${i + 1} 0 obj\n`.slice(0, 8)));
  });

  it('scales a long carousel down to a page size PDF readers open', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const text = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsBinaryString(pdfStripFromJpegs(Array(20).fill(jpeg), 1080, 1350));
    });
    // 20 slides would be 21600 wide: two thirds of that is the 14400 limit.
    expect(text).toContain('/MediaBox [0 0 14400 900]');
    expect(text).toContain('q 720 0 0 900 13680 0 cm /Im19 Do Q');
    expect(text).toContain('/Width 1080 /Height 1350'); // the pictures keep full resolution
  });
});

describe("the doctor's own colours", () => {
  it('draw the slides once picked, and the palette only until then', () => {
    expect(brandKit({ brand_preferences: { palette: 'Monochrome' } })).toMatchObject({ primary: '#111928', accent: '#667085' });
    const brand = { palette: 'Navy / teal', brand_colors: ['#b42318', '#FFFFFF'] };
    expect(brandKit({ brand_preferences: brand })).toMatchObject({ primary: '#B42318', accent: '#FFFFFF' });
    const gradientOnly = { palette: 'Navy / teal', brand_gradient: { from_color: '#5F9226', to_color: '#F1F8E7', angle: 160 } };
    expect(brandKit({ brand_preferences: gradientOnly })).toMatchObject({ primary: '#5F9226', accent: '#F1F8E7' });
    expect(brandKit({ brand_preferences: { brand_colors: ['#B42318'] } }).accent).toBe('#751710');
  });

  it('ignore the default palette and anything unreadable', () => {
    expect(chosenColours({ palette: 'Navy / teal' })).toEqual([]);
    expect(chosenColours({ brand_colors: ['nope', '#0d519b'], brand_gradients: [{ from_color: '#0D519B', to_color: '#78B833' }] })).toEqual(['#0D519B', '#78B833']);
  });
});

describe('the downloaded zip', () => {
  it('dates every file when it was made', async () => {
    const { zipFiles } = await import('./slideExport');
    const blob = zipFiles([{ name: 'a.txt', bytes: new Uint8Array([104, 105]) }], new Date(2026, 9, 28, 15, 18, 40));
    const bytes = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result));
      reader.readAsArrayBuffer(blob);
    });
    const view = new DataView(bytes.buffer);
    const date = view.getUint16(12, true);
    const time = view.getUint16(10, true);
    expect([(date >> 9) + 1980, (date >> 5) & 15, date & 31]).toEqual([2026, 10, 28]);
    expect([time >> 11, (time >> 5) & 63, (time & 31) * 2]).toEqual([15, 18, 40]);
  });
});
