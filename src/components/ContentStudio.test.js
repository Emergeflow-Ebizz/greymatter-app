import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { studioApi } from '../api';
import { exportCarousel } from '../lib/slideExport';
import { sampleSlides } from '../lib/carouselTemplates';
import { hslToHex } from '../lib/studioDesign';
import ContentStudio from './ContentStudio';

// The Content Studio on a plain carousel (no designed template), every feature in turn.
// Every API call is a mock: nothing is generated.
jest.mock('../api', () => ({
  studioApi: {
    workspace: jest.fn(), save: jest.fn(), regenerateCaption: jest.fn(), createVariant: jest.fn(), uploadBackground: jest.fn(),
    deleteBackground: jest.fn(), regenerateBackgrounds: jest.fn(), regeneratePicture: jest.fn(),
  },
}));
jest.mock('../lib/slideExport', () => ({
  exportCarousel: jest.fn(), download: jest.fn(), fileSlug: jest.requireActual('../lib/slideExport').fileSlug,
}));
jest.mock('./Layout', () => ({ children }) => <div>{children}</div>);

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ ...jest.requireActual('react-router-dom'), useNavigate: () => mockNavigate }));

beforeAll(() => {
  global.ResizeObserver = class { observe() {} disconnect() {} };
});

const PHOTO = { image_id: 10, overlay: 40, tone: 'dark', span: 1, part: 0 };
const slides = [
  { heading: 'Know your numbers', body: 'Check your blood pressure.', layout: null, background_image: PHOTO },
  { heading: 'Salt adds up', body: 'Less than 5 g a day.', layout: null, background_image: null },
];
const BRAND = {
  brand_colors: ['#8C1F26', '#EAF2FB'],
  brand_gradient: { from_color: '#083464', to_color: '#111928', angle: 160 },
  brand_gradients: [
    { from_color: '#083464', to_color: '#111928', angle: 160 },
    { from_color: '#F1F8E7', to_color: '#EAF2FB', angle: 160 },
  ],
};

function workspace(overrides = {}) {
  return {
    project: { id: 7, name: 'BP', topic: 'Blood pressure', language: 'English', status: 'In Review', template_id: null },
    doctor: { name: 'Dr. Kavya Rao', specialization: 'Cardiology' },
    settings: { brand_preferences: BRAND },
    design: {
      background: { kind: 'solid', color: '#FFFFFF' }, text_color: 'auto', font_family: 'Sora', font_size: 27, photo_position: 'bl', logo_position: 'br',
    },
    content: { English: { slides, caption: 'Caption', hashtags: ['#bp'] } },
    variants: ['English', 'Hindi', 'Marathi'].map((language) => ({ language, is_base: language === 'English', exists: language === 'English', locked: false })),
    templates: [{ id: 3, name: 'Clinic clean', description: 'Plain and clear.', required_tier: 'FREE', unlocked: true, layout: null }],
    background_images: [{ id: 10, url: '/p10.png', generated: true, original_filename: 'heart.png' }],
    template_layout: null,
    source_line: null,
    keyword_suggestions: ['Cardiologist in Pune', 'Doctor in Pune'],
    ...overrides,
  };
}

async function openStudio(ws = workspace()) {
  studioApi.workspace.mockResolvedValue(ws);
  studioApi.save.mockResolvedValue(ws);
  render(
    <MemoryRouter initialEntries={['/projects/7/studio']}>
      <ToastProvider><Routes><Route path="/projects/:id/studio" element={<ContentStudio />} /></Routes></ToastProvider>
    </MemoryRouter>,
  );
  await screen.findByText('Your colours');
}

const canvas = () => screen.getByLabelText('Slide 1 canvas');
const lastSave = () => studioApi.save.mock.calls[studioApi.save.mock.calls.length - 1][1];
const AUTOSAVE = { timeout: 4000 };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => window.confirm.mockRestore());

it('shows the colours and gradients picked at sign-up', async () => {
  await openStudio();
  const panel = screen.getByText('Your colours').closest('section');
  expect(within(panel).getByRole('button', { name: 'Your colour #8C1F26' })).toBeInTheDocument();
  expect(within(panel).getByRole('button', { name: 'Your colour #EAF2FB' })).toBeInTheDocument();
  expect(within(panel).getByRole('button', { name: 'Your gradient 1' })).toBeInTheDocument();
  expect(within(panel).getByRole('button', { name: 'Your gradient 2' })).toBeInTheDocument();
});

it('points to Settings when no colours were picked', async () => {
  await openStudio(workspace({ settings: { brand_preferences: { palette: 'Navy / teal' } } }));
  expect(screen.getByRole('link', { name: 'Add them in Settings' })).toHaveAttribute('href', '/settings/brand');
});

it('a picked colour fills the slide exactly and takes the photos off every slide', async () => {
  await openStudio();
  expect(canvas().querySelector('.slide-photo')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Your colour #8C1F26' }));
  expect(canvas()).toHaveStyle({ backgroundColor: '#8C1F26' });
  expect(canvas().querySelector('.slide-photo')).toBeNull();
  expect(screen.getByRole('button', { name: 'Your colour #8C1F26' })).toHaveAttribute('aria-pressed', 'true');
  expect(await screen.findByText(/Background photos are off/)).toBeInTheDocument();

  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(lastSave().design.background).toEqual({ kind: 'solid', color: '#8C1F26' });
  expect(lastSave().slides.map((s) => s.background_image)).toEqual([null, null]);
});

it('a picked gradient is drawn from its exact two colours', async () => {
  await openStudio();
  fireEvent.click(screen.getByRole('button', { name: 'Your gradient 2' }));
  expect(screen.getByRole('button', { name: 'Your gradient 2' })).toHaveAttribute('aria-pressed', 'true');
  expect(canvas().style.backgroundColor).toBe(''); // a gradient, not a flat colour
  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(lastSave().design.background).toEqual({ kind: 'gradient', from_color: '#F1F8E7', to_color: '#EAF2FB', angle: 160 });
});

it('the hue wheel shows the same colours it applies', async () => {
  await openStudio();
  const wheel = screen.getByRole('slider', { name: 'Gradient hue' });
  fireEvent.keyDown(wheel, { key: 'ArrowRight' }); // 212 -> 217
  fireEvent.click(screen.getByRole('button', { name: 'Apply this gradient' }));
  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(lastSave().design.background).toMatchObject({ kind: 'gradient', to_color: hslToHex(217) });
  // The wheel is drawn at the same saturation and lightness as hslToHex.
  expect(hslToHex(0)).toBe('#C32222');
});

it('undoes and redoes edits from the buttons and the keyboard', async () => {
  await openStudio();
  const undo = screen.getByRole('button', { name: 'Undo' });
  const redo = screen.getByRole('button', { name: 'Redo' });
  expect(undo).toBeDisabled();
  expect(redo).toBeDisabled();

  fireEvent.click(screen.getByRole('button', { name: 'Your colour #8C1F26' }));
  expect(undo).toBeEnabled();
  fireEvent.click(undo);
  expect(canvas()).toHaveStyle({ backgroundColor: '#FFFFFF' });
  expect(canvas().querySelector('.slide-photo')).not.toBeNull(); // the photo comes back too
  expect(redo).toBeEnabled();
  fireEvent.click(redo);
  expect(canvas()).toHaveStyle({ backgroundColor: '#8C1F26' });

  fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
  expect(canvas()).toHaveStyle({ backgroundColor: '#FFFFFF' });
  fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
  expect(canvas()).toHaveStyle({ backgroundColor: '#8C1F26' });
  fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
  fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
  expect(canvas()).toHaveStyle({ backgroundColor: '#8C1F26' });

  // What's on screen is what gets saved, undone or not.
  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(lastSave().design.background).toEqual({ kind: 'solid', color: '#8C1F26' });
  fireEvent.click(undo);
  await waitFor(() => expect(lastSave().design.background).toEqual({ kind: 'solid', color: '#FFFFFF' }), AUTOSAVE);
}, 15000);

it('a new edit after undo clears what could be redone', async () => {
  await openStudio();
  fireEvent.click(screen.getByRole('button', { name: 'Your colour #8C1F26' }));
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Larger text' }));
  expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
  expect(screen.getByText('28 px')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(screen.getByText('27 px')).toBeInTheDocument();
});

it('has no hashtags field, and exports without hashtags', async () => {
  await openStudio(workspace({ project: { ...workspace().project, status: 'Approved' } }));
  expect(screen.queryByLabelText('Hashtags')).not.toBeInTheDocument();
  expect(screen.queryByPlaceholderText('#hashtags')).not.toBeInTheDocument();
  exportCarousel.mockResolvedValue(new Blob());
  const presets = screen.getByText('Export presets').closest('section');
  fireEvent.click(within(presets.querySelector('.preset-row:nth-of-type(2)')).getByRole('button', { name: 'Export' }));
  await waitFor(() => expect(exportCarousel).toHaveBeenCalled());
  expect(exportCarousel.mock.calls[0][0]).toMatchObject({ caption: 'Caption', hashtags: [], includeCaption: true });
});

it('exports directly, without waiting for approval', async () => {
  await openStudio(); // not approved
  expect(screen.queryByText('Approve the content on the project page to export.')).not.toBeInTheDocument();
  screen.getAllByRole('button', { name: 'Export' }).forEach((b) => expect(b).toBeEnabled());
  exportCarousel.mockResolvedValue(new Blob());
  fireEvent.click(screen.getByRole('button', { name: 'Export', description: 'PNG set, one file per slide' }));
  await waitFor(() => expect(exportCarousel).toHaveBeenCalled());
  expect(exportCarousel.mock.calls[0][0]).toMatchObject({ includeCaption: false });
});

it('adds a slide before the closing slide, and deletes it again', async () => {
  await openStudio();
  const list = screen.getByRole('button', { name: /Slides/ });
  fireEvent.click(list);
  const items = () => [...document.querySelectorAll('.slide-list > button')].map((b) => b.textContent);
  expect(items()).toEqual(['1Know your numbers', '2Salt adds up', '+ Add slide', '+Closing slide']);
  fireEvent.click(screen.getByRole('button', { name: '+ Add slide' }));
  expect(items()).toEqual(['1Know your numbers', '2Salt adds up', '3New slide', '+ Add slide', '+Closing slide']);
  expect(screen.getByLabelText('Slide heading')).toHaveValue('New slide'); // opens for editing
  fireEvent.click(screen.getByRole('button', { name: 'Delete slide' }));
  expect(items()).toEqual(['1Know your numbers', '2Salt adds up', '+ Add slide', '+Closing slide']);
});

it('edits the wording and the text style, and saves them', async () => {
  await openStudio();
  fireEvent.click(screen.getByRole('button', { name: 'Edit wording' }));
  fireEvent.change(screen.getByLabelText('Slide heading'), { target: { value: 'Know your BP' } });
  fireEvent.change(screen.getByLabelText('Slide body'), { target: { value: 'Every year after 30.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  fireEvent.click(screen.getByRole('button', { name: 'Bold' }));
  expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Smaller text' }));
  fireEvent.change(screen.getByLabelText('Typeface'), { target: { value: 'Manrope' } });
  fireEvent.change(screen.getByLabelText('Caption'), { target: { value: 'New caption' } });

  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  const body = lastSave();
  expect(body.slides[0]).toMatchObject({ heading: 'Know your BP', body: 'Every year after 30.', text_style: { bold: true, italic: false, underline: false } });
  expect(body.design).toMatchObject({ font_size: 26, font_family: 'Manrope' });
  expect(body.caption).toBe('New caption');
});

it('sets a text colour and the photo and logo corners', async () => {
  await openStudio();
  fireEvent.click(screen.getByRole('button', { name: 'Text #8C1F26' }));
  const placement = screen.getByText('Photo & logo placement').closest('section');
  const [photoRow, logoRow] = placement.querySelectorAll('.place-grid');
  fireEvent.click(within(photoRow).getByRole('button', { name: 'Top left' }));
  fireEvent.click(within(logoRow).getByRole('button', { name: 'Hidden' }));
  expect(within(logoRow).getByRole('button', { name: /Top left/ })).toBeDisabled(); // the logo can't share the photo's corner
  expect(within(photoRow).getByRole('button', { name: 'Hidden' })).toBeEnabled();
  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(lastSave().design).toMatchObject({ text_color: '#8C1F26', photo_position: 'tl', logo_position: 'hidden' });
});

it('places a background photo, tints it, spreads it and removes it', async () => {
  await openStudio();
  fireEvent.click(screen.getByRole('button', { name: 'Light' }));
  fireEvent.change(screen.getByLabelText('Tint strength'), { target: { value: '60' } });
  expect(screen.getByText('60%')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Spread across all slides' }));
  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(lastSave().slides.map((s) => s.background_image)).toEqual([
    { image_id: 10, overlay: 60, tone: 'light', span: 2, part: 0 },
    { image_id: 10, overlay: 60, tone: 'light', span: 2, part: 1 },
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Remove from slide' }));
  expect(canvas().querySelector('.slide-photo')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Use heart.png behind this slide' }));
  expect(canvas().querySelector('.slide-photo')).toHaveAttribute('src', '/p10.png');
});

it('picks a template and resets the design', async () => {
  await openStudio();
  fireEvent.change(screen.getByLabelText('Template'), { target: { value: '3' } });
  expect(screen.getByText('Plain and clear.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Your colour #8C1F26' }));
  const kit = screen.getByText('Brand kit').closest('section');
  fireEvent.click(within(kit).getByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(lastSave()).toMatchObject({ template_id: 3, design: { background: { kind: 'template' }, text_color: 'auto' } });
});

it('regenerates the caption, keeping other edits', async () => {
  await openStudio();
  fireEvent.click(screen.getByRole('button', { name: 'Your colour #8C1F26' }));
  const next = workspace({ content: { English: { slides, caption: 'A fresh caption', hashtags: [] } } });
  studioApi.regenerateCaption.mockResolvedValue(next);
  fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
  await waitFor(() => expect(screen.getByLabelText('Caption')).toHaveValue('A fresh caption'));
  expect(canvas()).toHaveStyle({ backgroundColor: '#8C1F26' });
});

it('writes a language version after confirming', async () => {
  await openStudio();
  const hindi = { slides: slides.map((s) => ({ ...s, heading: 'अपने नंबर जानें' })), caption: 'कैप्शन', hashtags: [] };
  studioApi.createVariant.mockResolvedValue(workspace({
    content: { English: workspace().content.English, Hindi: hindi },
    variants: workspace().variants.map((v) => (v.language === 'Hindi' ? { ...v, exists: true } : v)),
  }));
  fireEvent.click(screen.getByRole('button', { name: 'हिन्दी +' }));
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Generate in Hindi' }));
  await waitFor(() => expect(studioApi.createVariant).toHaveBeenCalledWith(7, 'Hindi'));
  expect(await screen.findByLabelText('Caption')).toHaveValue('कैप्शन');
  // A fresh language starts a fresh history.
  expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

it('opens the carousel full screen', async () => {
  await openStudio();
  fireEvent.click(screen.getByRole('button', { name: 'View full screen' }));
  expect(document.querySelector('.carousel-fs, [class*="carousel-fs"]')).not.toBeNull();
});

it('a designed template takes a picked colour exactly, with no veil, and readable text', async () => {
  const tplSlides = sampleSlides('vitals').map((s, i) => ({ ...s, background_image: i === 0 ? PHOTO : null }));
  await openStudio(workspace({
    project: { ...workspace().project, template_id: 11 },
    content: { English: { slides: tplSlides, caption: 'Caption', hashtags: [] } },
    templates: [{ id: 11, name: 'Vital Signs', description: '', required_tier: 'FREE', unlocked: true, layout: 'vitals' }],
    template_layout: 'vitals',
  }));
  const slide1 = () => document.querySelector('.carousel-cell .tpl-s1');
  expect(slide1()).toHaveClass('mode-photo');
  fireEvent.click(screen.getByRole('button', { name: 'Your colour #EAF2FB' }));
  expect(slide1()).toHaveClass('mode-brand');
  expect(slide1()).toHaveStyle({ backgroundColor: '#EAF2FB' });
  expect(slide1().querySelector('.tpl-veil')).toBeNull();
  expect(slide1().querySelector('.tpl-photo')).toBeNull();
  // A dark template on a light colour: its text turns dark to read.
  expect(slide1()).toHaveClass('ink-dark');
  fireEvent.click(screen.getByRole('button', { name: 'Your colour #8C1F26' }));
  expect(slide1()).not.toHaveClass('ink-dark');
  expect(slide1()).toHaveStyle({ backgroundColor: '#8C1F26' });
});

const SOURCE = 'Source: The Hindu - https://thehindu.com/bp';

it('turns the news source in the caption on and off', async () => {
  await openStudio(workspace({ source_line: SOURCE, content: { English: { slides, caption: `Caption

${SOURCE}`, hashtags: [] } } }));
  const toggle = screen.getByRole('switch', { name: 'Include sources in the caption' });
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  fireEvent.click(toggle);
  expect(screen.getByLabelText('Caption')).toHaveValue('Caption');
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(lastSave().caption).toBe('Caption');
  fireEvent.click(toggle);
  expect(screen.getByLabelText('Caption')).toHaveValue(`Caption

${SOURCE}`);
});

it('has no source to include for a topic that did not come from the news', async () => {
  await openStudio();
  expect(screen.getByRole('switch', { name: 'Include sources in the caption' })).toBeDisabled();
  expect(screen.getByText(/no source to add/)).toBeInTheDocument();
});

it('adds English keywords to the caption, from suggestions or typed, and removes them', async () => {
  const hindi = 'अपने रक्तचाप को जानें';
  await openStudio(workspace({ project: { ...workspace().project, language: 'Hindi' }, content: { Hindi: { slides, caption: hindi, hashtags: [] } } }));
  const caption = () => screen.getByLabelText('Caption');
  fireEvent.click(screen.getByRole('button', { name: 'Add keyword Cardiologist in Pune' }));
  expect(caption()).toHaveValue(`${hindi}

📍 Cardiologist in Pune`);
  expect(screen.queryByRole('button', { name: 'Add keyword Cardiologist in Pune' })).not.toBeInTheDocument();

  // Typed in another script: refused, the caption stays as it is.
  fireEvent.change(screen.getByLabelText('Add a keyword'), { target: { value: 'पुणे डॉक्टर' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/English/);
  expect(caption()).toHaveValue(`${hindi}

📍 Cardiologist in Pune`);

  fireEvent.change(screen.getByLabelText('Add a keyword'), { target: { value: '  Heart clinic   Baner ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(caption()).toHaveValue(`${hindi}

📍 Cardiologist in Pune | Heart clinic Baner`);
  expect(screen.getByLabelText('Add a keyword')).toHaveValue('');

  fireEvent.click(screen.getByRole('button', { name: 'Remove keyword Cardiologist in Pune' }));
  expect(caption()).toHaveValue(`${hindi}

📍 Heart clinic Baner`);
  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(lastSave()).toMatchObject({ language: 'Hindi', caption: `${hindi}

📍 Heart clinic Baner` });
});

it('a regenerated caption keeps the keywords and the source choice', async () => {
  // Source switched off and keywords changed here, before regenerating.
  await openStudio(workspace({ source_line: SOURCE, content: { English: { slides, caption: 'Old\n\n📍 Heart clinic Baner', hashtags: [] } } }));
  studioApi.regenerateCaption.mockResolvedValue(workspace({
    source_line: SOURCE, content: { English: { slides, caption: `New\n\n📍 Cardiologist in Pune\n\n${SOURCE}`, hashtags: [] } },
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
  await waitFor(() => expect(screen.getByLabelText('Caption')).toHaveValue('New\n\n📍 Heart clinic Baner'));
});

it('rewrites the caption around keywords the doctor added', async () => {
  await openStudio();
  expect(screen.queryByRole('button', { name: /Rewrite caption with these keywords/ })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Add a keyword'), { target: { value: 'Heart clinic Baner' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add keyword Cardiologist in Pune' }));

  const written = 'Your heart deserves a check. Visit our Heart clinic Baner, or any Cardiologist in Pune.\n\n📍 Heart clinic Baner | Cardiologist in Pune';
  studioApi.regenerateCaption.mockResolvedValue(workspace({ content: { English: { slides, caption: written, hashtags: [] } } }));
  fireEvent.click(screen.getByRole('button', { name: /Rewrite caption with these keywords/ }));
  await waitFor(() => expect(studioApi.regenerateCaption).toHaveBeenCalledWith(7, 'English', ['Heart clinic Baner', 'Cardiologist in Pune']));
  await waitFor(() => expect(screen.getByLabelText('Caption')).toHaveValue(written));
  expect(await screen.findByText(/written around your keywords/)).toBeInTheDocument();
  // Done: the offer goes until the keywords change again.
  expect(screen.queryByRole('button', { name: /Rewrite caption with these keywords/ })).not.toBeInTheDocument();
});

it('a plain Regenerate leaves the keywords to the profile when none were set', async () => {
  await openStudio();
  studioApi.regenerateCaption.mockResolvedValue(workspace());
  fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
  await waitFor(() => expect(studioApi.regenerateCaption).toHaveBeenCalledWith(7, 'English', undefined));
});

it('opens with nothing to undo, even when React loads the workspace twice (StrictMode)', async () => {
  const { StrictMode } = jest.requireActual('react');
  let calls = 0;
  // The second load answers a moment after the first, as on a real network.
  studioApi.workspace.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(workspace()), calls++ ? 60 : 10)));
  studioApi.save.mockResolvedValue(workspace());
  render(
    <StrictMode>
      <MemoryRouter initialEntries={['/projects/7/studio']}>
        <ToastProvider><Routes><Route path="/projects/:id/studio" element={<ContentStudio />} /></Routes></ToastProvider>
      </MemoryRouter>
    </StrictMode>,
  );
  await screen.findByText('Your colours');
  await waitFor(() => expect(studioApi.workspace).toHaveBeenCalledTimes(2));
  await new Promise((r) => setTimeout(r, 150));
  expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  // A real edit is still a step.
  fireEvent.click(screen.getByRole('button', { name: 'Your colour #8C1F26' }));
  expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
});
