import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { studioApi } from '../api';
import { sampleSlides } from '../lib/carouselTemplates';
import ContentStudio from './ContentStudio';

// Every API call is a mock: nothing is generated.
jest.mock('../api', () => ({
  studioApi: {
    workspace: jest.fn(), save: jest.fn(), regeneratePicture: jest.fn(), uploadBackground: jest.fn(),
  },
}));
jest.mock('./Layout', () => ({ children }) => <div>{children}</div>);

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ ...jest.requireActual('react-router-dom'), useNavigate: () => mockNavigate }));

beforeAll(() => {
  global.ResizeObserver = class { observe() {} disconnect() {} };
});

const slides = sampleSlides('vitals').map((s, i) => ({ ...s, template: { ...s.template, image: i < 2 ? { image_id: 10 + i } : null } }));

function workspace(overrides = {}) {
  return {
    project: { id: 7, name: 'BP', topic: 'Blood pressure', language: 'English', status: 'In Review', template_id: 11 },
    doctor: { name: 'Dr. Kavya Rao', specialization: 'General Physician' },
    settings: { brand_preferences: {} },
    design: { background: { kind: 'template' }, text_color: 'auto', font_family: 'Sora', font_size: 27, photo_position: 'bl', logo_position: 'br' },
    content: { English: { slides, caption: 'Caption', hashtags: [] } },
    variants: ['English', 'Hindi', 'Marathi'].map((language) => ({ language, is_base: language === 'English', exists: language === 'English', locked: false })),
    templates: [{ id: 11, name: 'Vital Signs', description: '', required_tier: 'FREE', unlocked: true, layout: 'vitals' }],
    background_images: [{ id: 10, url: '/p10.png', generated: true }, { id: 11, url: '/p11.png', generated: true }],
    template_layout: 'vitals',
    ...overrides,
  };
}

async function openStudio() {
  studioApi.workspace.mockResolvedValue(workspace());
  render(
    <MemoryRouter initialEntries={['/projects/7/studio']}>
      <ToastProvider><Routes><Route path="/projects/:id/studio" element={<ContentStudio />} /></Routes></ToastProvider>
    </MemoryRouter>,
  );
  await screen.findByText(/Vital Signs template/);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => window.confirm.mockRestore());

// Edits save themselves about 1.5s after the last one.
const AUTOSAVE = { timeout: 4000 };

it('edits a template slide in place and auto-saves every field', async () => {
  await openStudio();
  // The template's own slides, fixed in number: no adding or deleting.
  expect(screen.queryByText('+ Add slide')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Delete slide' })).toBeDisabled();
  expect(screen.queryByLabelText('Typeface')).not.toBeInTheDocument();
  // No manual save or discard: only a way back.
  expect(screen.queryByRole('button', { name: 'Save to project' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Discard' })).not.toBeInTheDocument();
  expect(screen.getByText('All changes saved')).toBeInTheDocument();

  studioApi.save.mockResolvedValue(workspace());
  const title = screen.getByRole('textbox', { name: 'Edit title' });
  title.textContent = 'Your numbers, made simple';
  fireEvent.blur(title);
  expect(await screen.findByText('Saving…')).toBeInTheDocument();
  await waitFor(() => expect(studioApi.save).toHaveBeenCalledTimes(1), AUTOSAVE);
  expect(mockNavigate).not.toHaveBeenCalled(); // stays in the studio
  expect(await screen.findByText('All changes saved')).toBeInTheDocument();
  const body = studioApi.save.mock.calls[0][1];
  expect(body.slides[0].template.title).toBe('Your numbers, made simple');
  expect(body.slides[0].heading).toBe('Your numbers, made simple');
  expect(body.slides.map((s) => s.template.image)).toEqual([{ image_id: 10 }, { image_id: 11 }, null, null]);
});

it("regenerates only the clicked slide's picture, after confirming its cost", async () => {
  await openStudio();
  fireEvent.click(screen.getByRole('button', { name: "Change slide 1's picture" }));
  const menu = screen.getByRole('dialog', { name: 'Slide picture' });
  expect(within(menu).getByText(/Only this picture changes/)).toBeInTheDocument();

  studioApi.regeneratePicture.mockResolvedValue({
    workspace: workspace({ background_images: [...workspace().background_images, { id: 42, url: '/p42.png', generated: true }] }),
    image: { image_id: 42 },
  });
  fireEvent.click(within(menu).getByRole('button', { name: /Regenerate image/ }));
  await waitFor(() => expect(studioApi.regeneratePicture).toHaveBeenCalledWith(7, 'English', slides, 0));
  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('1 AI credit and 1 image'));
  await waitFor(() => expect(document.querySelector('.carousel-cell .tpl-s1 .tpl-pic-img')).toHaveAttribute('src', '/p42.png'));
  // Slide 2 keeps its picture.
  expect(document.querySelector('.carousel-cell .tpl-s2 .tpl-pic-img')).toHaveAttribute('src', '/p11.png');

  studioApi.save.mockResolvedValue(workspace());
  await waitFor(() => expect(studioApi.save).toHaveBeenCalled(), AUTOSAVE);
  expect(studioApi.save.mock.calls[0][1].slides.map((s) => s.template.image)).toEqual([{ image_id: 42 }, { image_id: 11 }, null, null]);
});

it('saves pending edits before going back to the project', async () => {
  await openStudio();
  studioApi.save.mockResolvedValue(workspace());
  const title = screen.getByRole('textbox', { name: 'Edit title' });
  title.textContent = 'Straight back';
  fireEvent.blur(title);
  fireEvent.click(screen.getByRole('button', { name: 'Back to project' }));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/projects/7', expect.anything()));
  expect(studioApi.save).toHaveBeenCalledTimes(1);
  expect(studioApi.save.mock.calls[0][1].slides[0].template.title).toBe('Straight back');
});

it('a failed save says so and is retried', async () => {
  await openStudio();
  studioApi.save.mockRejectedValueOnce({ response: { data: { detail: 'Server busy' } } }).mockResolvedValue(workspace());
  const title = screen.getByRole('textbox', { name: 'Edit title' });
  title.textContent = 'Try again';
  fireEvent.blur(title);
  expect(await screen.findByText('Save failed, retrying', {}, AUTOSAVE)).toBeInTheDocument();
  await waitFor(() => expect(studioApi.save).toHaveBeenCalledTimes(2), { timeout: 8000 });
  expect(await screen.findByText('All changes saved')).toBeInTheDocument();
}, 15000);

it('ends on the closing slide, which can be turned off and given its own call to action', async () => {
  await openStudio();
  expect(screen.getAllByLabelText('Closing slide').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Book your consultation today').length).toBeGreaterThan(0);

  studioApi.save.mockResolvedValue(workspace());
  fireEvent.change(screen.getByLabelText('Call to action'), { target: { value: 'Call us to book' } });
  await waitFor(() => expect(studioApi.save).toHaveBeenCalledTimes(1), AUTOSAVE);
  expect(studioApi.save.mock.calls[0][1].design.closing_cta).toBe('Call us to book');

  fireEvent.click(screen.getByRole('switch', { name: 'Show the closing slide' }));
  expect(screen.queryByLabelText('Closing slide')).not.toBeInTheDocument();
  await waitFor(() => expect(studioApi.save).toHaveBeenCalledTimes(2), AUTOSAVE);
  expect(studioApi.save.mock.calls[1][1].design.closing_slide).toBe(false);
});

it('selects a design element, hides it, and brings it back from the hidden list', async () => {
  await openStudio();
  studioApi.save.mockResolvedValue(workspace());
  const tag = document.querySelector('.carousel-cell .tpl-s1 [data-el="tag"]');
  fireEvent.pointerDown(tag);
  const toolbar = screen.getByRole('toolbar', { name: 'Slide tag element' });
  fireEvent.click(within(toolbar).getByRole('button', { name: 'Larger' }));
  fireEvent.click(within(toolbar).getByRole('button', { name: 'Hide' }));
  expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
  expect(screen.getByText('Hidden elements')).toBeInTheDocument();

  await waitFor(() => expect(studioApi.save).toHaveBeenCalledTimes(1), AUTOSAVE);
  expect(studioApi.save.mock.calls[0][1].slides[0].elements.tag).toEqual({ dx: 0, dy: 0, scale: 1.1, hidden: true, color: null, text: null, font: null, size: null });

  fireEvent.click(screen.getByRole('button', { name: 'Show' }));
  expect(screen.queryByText('Hidden elements')).not.toBeInTheDocument();
}, 15000);

it('can remove a picture, leaving the placeholder art', async () => {
  await openStudio();
  fireEvent.click(screen.getByRole('button', { name: 'Next slide' })); // only the slide in view is editable
  fireEvent.click(screen.getByRole('button', { name: "Change slide 2's picture" }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Slide picture' })).getByRole('button', { name: 'Remove picture' }));
  expect(document.querySelector('.carousel-cell .tpl-s2 .tpl-pic-img')).toBeNull();
  expect(document.querySelector('.carousel-cell .tpl-s2 .tpl-placeholder')).not.toBeNull();
});

it('goes back to the template design from the background panel', async () => {
  studioApi.workspace.mockResolvedValue(workspace({ design: { ...workspace().design, background: { kind: 'gradient', from_color: '#0D519B', to_color: '#2A78C2', angle: 160 } } }));
  render(
    <MemoryRouter initialEntries={['/projects/7/studio']}>
      <ToastProvider><Routes><Route path="/projects/:id/studio" element={<ContentStudio />} /></Routes></ToastProvider>
    </MemoryRouter>,
  );
  await screen.findByText(/Vital Signs template/);
  expect(document.querySelector('.carousel-cell .tpl-s1')).toHaveClass('mode-brand');
  fireEvent.click(screen.getByRole('button', { name: 'Use template design' }));
  expect(document.querySelector('.carousel-cell .tpl-s1')).toHaveClass('mode-template');
});
