import { closingBackground, mixHex, plainClosingBackground, usesTemplateLook } from './closingBackground';

const kit = { primary: '#0D519B', accent: '#0E9F9A', ink: '#111928', surface: '#F4F6F8' };

it('a gradient across the carousel carries on from the last slide\'s stretch of it', () => {
  const design = { background: { kind: 'gradient', from_color: '#000000', to_color: '#FFFFFF', angle: 160 } };
  // Four slides: the last one shows the final quarter, from 75% of the way to the end colour.
  expect(plainClosingBackground({ design, kit, index: 3, count: 4 })).toEqual({ kind: 'gradient', from_color: '#BFBFBF', to_color: '#FFFFFF', angle: 160 });
  expect(plainClosingBackground({ design, kit, index: 0, count: 1 }).from_color).toBe('#000000');
});

it('a flat colour becomes a gentle gradient of that same colour', () => {
  const g = plainClosingBackground({ design: { background: { kind: 'solid', color: '#8C1F26' } }, kit });
  expect(g.from_color).toBe('#8C1F26');
  expect(g.to_color).toBe(mixHex('#8C1F26', '#000000', 0.14));
  // Near-black lightens a touch instead of going darker.
  expect(plainClosingBackground({ design: { background: { kind: 'solid', color: '#050505' } }, kit }).to_color).toBe(mixHex('#050505', '#FFFFFF', 0.14));
});

it("a designed template's own look uses the last slide's base colour", () => {
  const design = { background: { kind: 'template' } };
  expect(plainClosingBackground({ layout: 'warm', design, kit }).from_color).toBe('#FFF1EA');
  // Pastel Panels changes colour per slide: slide 4's lilac-blue.
  expect(plainClosingBackground({ layout: 'pastel', design, kit, index: 3, count: 4 }).from_color).toBe('#DFEAFF');
  expect(usesTemplateLook({ layout: 'warm', design })).toBe(true);
  expect(usesTemplateLook({ layout: 'warm', design: { background: { kind: 'solid', color: '#8C1F26' } } })).toBe(false);
});

it('a plain carousel on the default look uses the brand kit colour', () => {
  expect(plainClosingBackground({ design: { background: { kind: 'template' } }, kit }).from_color).toBe('#0D519B');
});

describe('with a photo on the last slide', () => {
  const realFetch = global.fetch;
  const realGetContext = HTMLCanvasElement.prototype.getContext;
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, blob: async () => new Blob() });
    global.createImageBitmap = jest.fn().mockResolvedValue({ width: 300, height: 400, close() {} });
    // Top half pure red, bottom half pure blue.
    const data = new Uint8ClampedArray(8 * 10 * 4);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 8; x++) data.set(y < 5 ? [255, 0, 0, 255] : [0, 0, 255, 255], (y * 8 + x) * 4);
    HTMLCanvasElement.prototype.getContext = () => ({ drawImage: jest.fn(), getImageData: () => ({ data }) });
  });
  afterEach(() => {
    global.fetch = realFetch;
    HTMLCanvasElement.prototype.getContext = realGetContext;
    delete global.createImageBitmap;
  });

  it("takes the photo's own colours, top to bottom, under the slide's tint", async () => {
    const slide = { background_image: { image_id: 1, overlay: 0, tone: 'dark', span: 1, part: 0 } };
    expect(await closingBackground({ design: {}, kit, slide, photoUrl: '/p.jpg' })).toEqual({ kind: 'gradient', from_color: '#FF0000', to_color: '#0000FF', angle: 180 });
    const tinted = await closingBackground({ design: {}, kit, slide: { background_image: { ...slide.background_image, overlay: 50 } }, photoUrl: '/p.jpg' });
    expect(tinted.from_color).toBe('#880D14'); // half red, half the dark tint (#111928)
  });

  it("in a template, under the template's veil", async () => {
    const slide = { background_image: { image_id: 1, span: 1, part: 0 } };
    const g = await closingBackground({ layout: 'warm', design: { background: { kind: 'template' } }, kit, slide, photoUrl: '/p.jpg' });
    expect(g.from_color).toBe(mixHex('#FF0000', '#FFF1EA', 0.7));
  });

  it('falls back to the plain colours when the photo cannot be read', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403 });
    const slide = { background_image: { image_id: 1 } };
    const design = { background: { kind: 'solid', color: '#8C1F26' } };
    expect((await closingBackground({ design, kit, slide, photoUrl: '/p.jpg' })).from_color).toBe('#8C1F26');
  });
});

it('a colour that is missing or not a colour falls back instead of breaking', () => {
  expect(plainClosingBackground({ layout: 'warm', design: { background: { kind: 'solid' } }, kit }).from_color).toBe('#FFF1EA');
  expect(plainClosingBackground({ design: { background: { kind: 'gradient', from_color: 'red' } }, kit: null }).from_color).toBe('#0D519B');
});
