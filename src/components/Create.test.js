import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { plansApi, projectsApi, settingsApi, studioApi, templatesApi } from '../api';
import Create from './Create';

// Every API call is a mock: nothing is generated.
jest.mock('../api', () => ({
  plansApi: { usage: jest.fn() },
  projectsApi: {
    ideas: jest.fn(), refineIdea: jest.fn(), create: jest.fn(), uploadReferenceImage: jest.fn(), approveStrategy: jest.fn(),
    saveDraft: jest.fn(), get: jest.fn(),
  },
  settingsApi: { get: jest.fn() },
  studioApi: { access: jest.fn() },
  templatesApi: { list: jest.fn() },
}));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { plan_tier: 'PRO' } }) }));
jest.mock('./Layout', () => ({ children }) => <div>{children}</div>);

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ ...jest.requireActual('react-router-dom'), useNavigate: () => mockNavigate }));

const oneIdea = (prefix, n) => ({ title: `${prefix} idea ${n}`, hook: `${prefix} hook ${n}`, plan: `${prefix} plan ${n}` });
const round = (prefix) => Array.from({ length: 5 }, (_, i) => oneIdea(prefix, i + 1));
// The API as the web app uses it: one idea per request, numbered after the ones already shown.
const oneByOne = (prefix) => (body) => Promise.resolve({ ideas: [oneIdea(prefix, (body.previous || []).length + 1)] });

beforeEach(() => {
  jest.clearAllMocks();
  plansApi.usage.mockResolvedValue({ credits_used: 0, credits_limit: 100 });
  settingsApi.get.mockResolvedValue({});
  templatesApi.list.mockResolvedValue([]);
  projectsApi.approveStrategy.mockResolvedValue({ id: 42 });
  projectsApi.saveDraft.mockResolvedValue({ id: 42 });
  studioApi.access.mockResolvedValue({ available: true });
});

const renderCreate = () => render(<MemoryRouter><ToastProvider><Create /></ToastProvider></MemoryRouter>);
const topIdea = () => document.querySelector('.idea-top .idea-title').textContent;
const SELECT = 'Select idea & generate content';

async function generateIdeas() {
  fireEvent.change(screen.getByLabelText('Topic'), { target: { value: '  Blood pressure basics ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Generate ideas' }));
  await screen.findByText('Pick the idea to build on');
  await screen.findByRole('group', { name: 'Idea 1 of 5' });
}

const writing = () => document.querySelector('.idea-loading'); // eslint-disable-line testing-library/no-node-access
// The next arrow: a new idea is written when it goes past the last one.
async function nextIdea() {
  fireEvent.click(screen.getByRole('button', { name: 'Next idea' }));
  await waitFor(() => expect(writing()).toBeNull());
}

it('writes one idea at a time: the next only when the doctor moves past the last one', async () => {
  let release;
  projectsApi.ideas.mockImplementationOnce((body) => new Promise((resolve) => { release = () => resolve(oneByOne('First')(body)); }));
  projectsApi.ideas.mockImplementation(oneByOne('First'));
  renderCreate();
  fireEvent.change(screen.getByLabelText('Topic'), { target: { value: '  Blood pressure basics ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Generate ideas' }));

  // The deck shows at once, with the loader writing idea 1 on top.
  expect(await screen.findByRole('status', { name: 'Writing idea 1 of 5' })).toBeInTheDocument();
  expect(screen.getByText('Idea 1 of 5', { selector: '.idea-loading-kicker' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next idea' })).toBeDisabled();
  expect(screen.getByRole('button', { name: SELECT })).toBeDisabled();
  await (async () => release())();
  await screen.findByRole('group', { name: 'Idea 1 of 5' });

  expect(projectsApi.ideas).toHaveBeenCalledTimes(1);
  expect(projectsApi.ideas.mock.calls[0][0]).toMatchObject({
    topic: 'Blood pressure basics', content_types: ['Carousel'], language: 'English', details: '', previous: [], count: 1,
  });
  expect(projectsApi.create).not.toHaveBeenCalled();
  expect(topIdea()).toBe('First idea 1');
  const deck = screen.getByRole('region', { name: 'Ideas' });
  expect(within(deck).getAllByRole('group')).toHaveLength(1);
  expect(screen.getByText('“First hook 1”')).toBeInTheDocument();
  const layers = () => deck.querySelectorAll('.idea-layer'); // eslint-disable-line testing-library/no-node-access
  expect(layers()).toHaveLength(3);
  // Five dots: one written, the next one ready to be asked for, the rest waiting.
  expect(screen.getByRole('button', { name: 'Write idea 2' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Write idea 3' })).toBeDisabled();

  // Next writes idea 2, telling the API which idea was already shown.
  await nextIdea();
  expect(topIdea()).toBe('First idea 2');
  expect(projectsApi.ideas).toHaveBeenCalledTimes(2);
  expect(projectsApi.ideas.mock.calls[1][0]).toMatchObject({ previous: ['First idea 1'], count: 1 });

  // Going back and forward again over ideas already written asks for nothing.
  fireEvent.click(screen.getByRole('button', { name: 'Previous idea' }));
  expect(topIdea()).toBe('First idea 1');
  fireEvent.click(screen.getByRole('button', { name: 'Next idea' }));
  expect(topIdea()).toBe('First idea 2');
  expect(projectsApi.ideas).toHaveBeenCalledTimes(2);

  // Up to five, then the deck goes round the ends with no more requests.
  await nextIdea();
  await nextIdea();
  await nextIdea();
  expect(topIdea()).toBe('First idea 5');
  expect(projectsApi.ideas).toHaveBeenCalledTimes(5);
  expect(projectsApi.ideas.mock.calls[4][0].previous).toEqual(['First idea 1', 'First idea 2', 'First idea 3', 'First idea 4']);
  fireEvent.click(screen.getByRole('button', { name: 'Next idea' }));
  expect(topIdea()).toBe('First idea 1');
  expect(projectsApi.ideas).toHaveBeenCalledTimes(5);

  // A dot, a tap on a card behind, and the arrow keys pick too.
  fireEvent.click(screen.getByRole('button', { name: 'Idea 2: First idea 2' }));
  expect(topIdea()).toBe('First idea 2');
  fireEvent.click(layers()[layers().length - 1]);
  expect(topIdea()).toBe('First idea 3');
  fireEvent.keyDown(deck, { key: 'ArrowLeft' });
  expect(topIdea()).toBe('First idea 2');
  fireEvent.keyDown(deck, { key: 'ArrowRight' });
  expect(topIdea()).toBe('First idea 3');
});

it('a failed next idea keeps the ideas already written', async () => {
  projectsApi.ideas.mockImplementation(oneByOne('First'));
  renderCreate();
  await generateIdeas();
  projectsApi.ideas.mockRejectedValueOnce({ response: { status: 503, data: { detail: 'The AI service is busy' } } });

  await nextIdea();
  expect(await screen.findByText('The AI service is busy')).toBeInTheDocument();
  expect(topIdea()).toBe('First idea 1');
  await nextIdea(); // trying again works
  expect(topIdea()).toBe('First idea 2');
});

it('selecting the idea on top creates the project, generates it and opens a carousel in the studio', async () => {
  projectsApi.ideas.mockImplementation(oneByOne('First'));
  projectsApi.create.mockResolvedValue({ id: 42 });
  renderCreate();
  await generateIdeas();

  await nextIdea();
  await nextIdea();
  fireEvent.click(screen.getByRole('button', { name: SELECT }));

  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/projects/42/studio', { replace: true }));
  expect(projectsApi.create).toHaveBeenCalledWith(expect.objectContaining({
    topic: 'Blood pressure basics', name: 'Blood pressure basics',
    idea: { title: 'First idea 3', hook: 'First hook 3', plan: 'First plan 3' },
  }));
  expect(projectsApi.approveStrategy).toHaveBeenCalledWith(42);
});

it('opens the project page when the studio is not available here', async () => {
  projectsApi.ideas.mockImplementation(oneByOne('First'));
  projectsApi.create.mockResolvedValue({ id: 42 });
  studioApi.access.mockResolvedValue({ available: false, message: 'Web only' });
  renderCreate();
  await generateIdeas();
  fireEvent.click(screen.getByRole('button', { name: SELECT }));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/projects/42', { replace: true }));
});

it('a failed generation still opens the saved project, with the error', async () => {
  projectsApi.ideas.mockImplementation(oneByOne('First'));
  projectsApi.create.mockResolvedValue({ id: 42 });
  projectsApi.approveStrategy.mockRejectedValue({ response: { status: 402, data: { detail: 'Out of credits' } } });
  renderCreate();
  await generateIdeas();
  fireEvent.click(screen.getByRole('button', { name: SELECT }));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/projects/42', { replace: true }));
  expect(await screen.findByText(/generating its content failed: Out of credits/)).toBeInTheDocument();
  expect(studioApi.access).not.toHaveBeenCalled();
});

it('refine rewrites only the idea on top and keeps the other four', async () => {
  projectsApi.ideas.mockImplementation(oneByOne('First'));
  projectsApi.refineIdea.mockResolvedValue({ idea: { title: 'Sharper idea', hook: 'Sharper hook', plan: 'Sharper plan' } });
  renderCreate();
  await generateIdeas();

  await nextIdea();
  await nextIdea();
  fireEvent.click(screen.getByRole('button', { name: 'Refine' }));
  const dialog = screen.getByRole('dialog', { name: 'Refine this idea' });
  expect(within(dialog).getByText('Describe your idea in more detail')).toBeInTheDocument();
  expect(within(dialog).getByText('First idea 3')).toBeInTheDocument();
  const submit = within(dialog).getByRole('button', { name: 'Refine this idea' });
  expect(submit).toBeDisabled(); // nothing described yet
  fireEvent.change(within(dialog).getByLabelText('Describe your idea'), { target: { value: ' For newly diagnosed patients ' } });
  fireEvent.click(submit);

  expect(await screen.findByText('“Sharper hook”')).toBeInTheDocument();
  expect(projectsApi.refineIdea).toHaveBeenCalledWith(expect.objectContaining({
    topic: 'Blood pressure basics', details: 'For newly diagnosed patients',
    idea: { title: 'First idea 3', hook: 'First hook 3', plan: 'First plan 3' },
  }));
  expect(projectsApi.ideas).toHaveBeenCalledTimes(3); // ideas 1 to 3; refining asks for no new idea
  // The refined idea stays on top, in its place; the others are unchanged.
  expect(topIdea()).toBe('Sharper idea');
  expect(screen.getByText('Refined with: “For newly diagnosed patients”')).toBeInTheDocument();
  await nextIdea();
  expect(topIdea()).toBe('First idea 4');
  fireEvent.click(screen.getByRole('button', { name: 'Previous idea' }));
  fireEvent.click(screen.getByRole('button', { name: 'Previous idea' }));
  expect(topIdea()).toBe('First idea 2');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('can go back to change the choices', async () => {
  projectsApi.ideas.mockImplementation(oneByOne('First'));
  renderCreate();
  await generateIdeas();
  fireEvent.click(screen.getByRole('button', { name: 'Change choices' }));
  expect(screen.getByLabelText('Topic')).toHaveValue('  Blood pressure basics ');
});


describe('content types', () => {
  it('can choose several', async () => {
    projectsApi.ideas.mockImplementation(oneByOne('First'));
    projectsApi.create.mockResolvedValue({ id: 9 });
    renderCreate();
    const pressed = (name) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

    fireEvent.click(screen.getByRole('button', { name: 'Reel content' }));
    expect([pressed('Carousel'), pressed('Reel content')]).toEqual(['true', 'true']);
    expect(screen.getByText(/a carousel and a reel script of up to 60 seconds, plus one caption for them all/i)).toBeInTheDocument();

    // Tapping one again leaves it out.
    fireEvent.click(screen.getByRole('button', { name: 'Carousel' }));
    expect(pressed('Carousel')).toBe('false');

    await generateIdeas();
    expect(projectsApi.ideas.mock.calls[0][0].content_types).toEqual(['Reel content']);
    fireEvent.click(screen.getByRole('button', { name: SELECT }));
    await waitFor(() => expect(projectsApi.create).toHaveBeenCalledWith(expect.objectContaining({ content_types: ['Reel content'] })));
    // No carousel: straight to the project page, without asking about the studio.
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/projects/9', { replace: true }));
    expect(studioApi.access).not.toHaveBeenCalled();
  });

  it('offers no All: every type can be picked on its own', () => {
    renderCreate();
    expect(screen.queryByRole('button', { name: 'All' })).not.toBeInTheDocument();
    expect(['Carousel', 'Reel content'].map((name) => screen.getByRole('button', { name }))).toHaveLength(2);
  });

  it('hides video script, images and single post for now', () => {
    renderCreate();
    ['Video script', 'Images', 'Single post'].forEach((name) => {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    });
  });

  it('needs at least one type before writing ideas', async () => {
    renderCreate();
    fireEvent.click(screen.getByRole('button', { name: 'Carousel' }));
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'BP' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate ideas' }));
    expect(await screen.findByText('Choose at least one type of content.', { selector: '.toast *, .toast' })).toBeInTheDocument();
    expect(projectsApi.ideas).not.toHaveBeenCalled();
  });
});

it('starts on the language picked last time, and its ideas are asked for in it', async () => {
  settingsApi.get.mockResolvedValue({ default_language: 'Marathi' });
  projectsApi.ideas.mockImplementation(oneByOne('Marathi'));
  renderCreate();
  await waitFor(() => expect(settingsApi.get).toHaveBeenCalled());
  await generateIdeas();

  expect(projectsApi.ideas.mock.calls[0][0]).toMatchObject({ language: 'Marathi' });
});

it('saves the page as a draft as the doctor goes, and the draft becomes the project', async () => {
  projectsApi.ideas.mockImplementation(oneByOne('First'));
  projectsApi.create.mockResolvedValue({ id: 42 });
  renderCreate();
  fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'Salt and BP' } });

  await waitFor(() => expect(projectsApi.saveDraft).toHaveBeenCalledWith(null, expect.objectContaining({
    step: 'details', topic: 'Salt and BP', state: expect.objectContaining({ form: expect.objectContaining({ topic: 'Salt and BP' }) }),
  })), { timeout: 2000 });
  // The address now reopens the draft.
  expect(mockNavigate).toHaveBeenCalledWith('/?draft=42', expect.objectContaining({ replace: true }));

  fireEvent.click(screen.getByRole('button', { name: 'Generate ideas' }));
  await screen.findByText('Pick the idea to build on');
  await waitFor(() => expect(projectsApi.saveDraft).toHaveBeenLastCalledWith(42, expect.objectContaining({
    step: 'ideas', state: expect.objectContaining({ ideas: [oneIdea('First', 1)], picked: 0 }),
  })), { timeout: 2000 });

  fireEvent.click(screen.getByRole('button', { name: SELECT }));
  await waitFor(() => expect(projectsApi.create).toHaveBeenCalledWith(expect.objectContaining({ draft_id: 42 })));
});

it('reopens a draft on the ideas step it was left on', async () => {
  projectsApi.get.mockResolvedValue({
    id: 7,
    draft_state: { step: 'ideas', form: { topic: 'Dengue signs', language: 'Hindi' }, ideas: round('Saved'), picked: 2, refined: {} },
  });
  render(<MemoryRouter initialEntries={['/create?draft=7']}><ToastProvider><Create /></ToastProvider></MemoryRouter>);

  expect(await screen.findByText('Pick the idea to build on')).toBeInTheDocument();
  expect(topIdea()).toBe('Saved idea 3');
  expect(projectsApi.get).toHaveBeenCalledWith(7);
  expect(settingsApi.get).not.toHaveBeenCalled(); // the draft keeps its own choices
});

describe('carousel slides', () => {
  it('chooses 2 to 10 slides, 4 by default, and sends the count', async () => {
    projectsApi.ideas.mockImplementation(oneByOne('First'));
    projectsApi.create.mockResolvedValue({ id: 9 });
    renderCreate();
    const slider = screen.getByLabelText('Carousel slides');
    expect(slider).toHaveValue('4');
    expect(slider).toHaveAttribute('min', '2');
    expect(slider).toHaveAttribute('max', '10');
    expect(screen.getByText(/contact details slide is added at the end/)).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: '7' } });
    expect(screen.getByText('7 slides')).toBeInTheDocument();

    await generateIdeas();
    fireEvent.click(screen.getByRole('button', { name: SELECT }));
    await waitFor(() => expect(projectsApi.create).toHaveBeenCalledWith(expect.objectContaining({ slide_count: 7 })));
  });

  it('only shows with a carousel', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('button', { name: 'Reel content' }));
    fireEvent.click(screen.getByRole('button', { name: 'Carousel' }));
    expect(screen.queryByLabelText('Carousel slides')).not.toBeInTheDocument();
  });
});

describe('templates', () => {
  it("shows an uploaded design's pages, and picking it makes the carousel in that design", async () => {
    templatesApi.list.mockResolvedValue([{
      id: 7, name: 'Heart Tips', category: 'Carousel', required_tier: 'FREE', description: 'From the admin panel',
      unlocked: true, layout: null, design_pages: ['https://cdn.test/p1.jpg', 'https://cdn.test/p2.jpg'],
    }]);
    renderCreate();
    await waitFor(() => expect(templatesApi.list).toHaveBeenCalled());

    fireEvent.click(await screen.findByText('Choose a carousel template (optional)'));
    const row = (await screen.findByText('Heart Tips')).closest('.template-row');
    expect(row).toHaveClass('designed');
    expect([...row.querySelectorAll('.design-pages img')].map((img) => img.getAttribute('src')))
      .toEqual(['https://cdn.test/p1.jpg', 'https://cdn.test/p2.jpg']);

    fireEvent.click(within(row).getByRole('button', { name: 'Use template' }));
    expect(await screen.findByText(/Heart Tips” selected. The carousel will be made in its design./)).toBeInTheDocument();
    expect(screen.getByText('Carousel template · Heart Tips')).toBeInTheDocument();
  });
});
