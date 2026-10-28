import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { plansApi, projectsApi, settingsApi, templatesApi } from '../api';
import Create from './Create';

// Every API call is a mock: nothing is generated.
jest.mock('../api', () => ({
  plansApi: { usage: jest.fn() },
  projectsApi: { ideas: jest.fn(), refineIdea: jest.fn(), create: jest.fn(), uploadReferenceImage: jest.fn() },
  settingsApi: { get: jest.fn() },
  templatesApi: { list: jest.fn() },
}));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { plan_tier: 'PRO' } }) }));
jest.mock('./Layout', () => ({ children }) => <div>{children}</div>);

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ ...jest.requireActual('react-router-dom'), useNavigate: () => mockNavigate }));

const round = (prefix) => Array.from({ length: 5 }, (_, i) => ({
  title: `${prefix} idea ${i + 1}`, hook: `${prefix} hook ${i + 1}`, plan: `${prefix} plan ${i + 1}`,
}));

beforeEach(() => {
  jest.clearAllMocks();
  plansApi.usage.mockResolvedValue({ credits_used: 0, credits_limit: 100 });
  settingsApi.get.mockResolvedValue({});
  templatesApi.list.mockResolvedValue([]);
});

const renderCreate = () => render(<MemoryRouter><ToastProvider><Create /></ToastProvider></MemoryRouter>);

async function generateIdeas() {
  fireEvent.change(screen.getByLabelText('Topic'), { target: { value: '  Blood pressure basics ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Generate ideas' }));
  await screen.findByText('Pick the idea to build on');
}

it('shows five ideas for the choices, without creating a project', async () => {
  projectsApi.ideas.mockResolvedValue({ ideas: round('First') });
  renderCreate();
  await generateIdeas();

  expect(projectsApi.ideas).toHaveBeenCalledTimes(1);
  expect(projectsApi.ideas.mock.calls[0][0]).toMatchObject({
    topic: 'Blood pressure basics', content_types: ['Carousel'], language: 'English', details: '', previous: [],
  });
  expect(projectsApi.create).not.toHaveBeenCalled();
  const options = within(screen.getByRole('radiogroup', { name: 'Ideas' })).getAllByRole('radio');
  expect(options).toHaveLength(5);
  expect(options[0]).toHaveAttribute('aria-checked', 'true'); // the first is picked to start with
  expect(screen.getByText('“First hook 3”')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Refine' })).toBeInTheDocument();
});

it('accepts the picked idea: the project is created from it and opened', async () => {
  projectsApi.ideas.mockResolvedValue({ ideas: round('First') });
  projectsApi.create.mockResolvedValue({ id: 42 });
  renderCreate();
  await generateIdeas();

  fireEvent.click(screen.getByRole('radio', { name: /First idea 3/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Accept idea' }));

  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/projects/42'));
  expect(projectsApi.create).toHaveBeenCalledWith(expect.objectContaining({
    topic: 'Blood pressure basics', name: 'Blood pressure basics',
    idea: { title: 'First idea 3', hook: 'First hook 3', plan: 'First plan 3' },
  }));
});

it('refine rewrites only the picked idea and keeps the other four', async () => {
  projectsApi.ideas.mockResolvedValue({ ideas: round('First') });
  projectsApi.refineIdea.mockResolvedValue({ idea: { title: 'Sharper idea', hook: 'Sharper hook', plan: 'Sharper plan' } });
  renderCreate();
  await generateIdeas();

  fireEvent.click(screen.getByRole('radio', { name: /First idea 3/ }));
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
  expect(projectsApi.ideas).toHaveBeenCalledTimes(1); // no new round of five
  const cards = within(screen.getByRole('radiogroup', { name: 'Ideas' })).getAllByRole('radio');
  expect(cards.map((c) => c.querySelector('.idea-title').textContent)).toEqual(
    ['First idea 1', 'First idea 2', 'Sharper idea', 'First idea 4', 'First idea 5'],
  );
  expect(cards[2]).toHaveAttribute('aria-checked', 'true');
  expect(within(cards[2]).getByText('Refined with: “For newly diagnosed patients”')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('can go back to change the choices', async () => {
  projectsApi.ideas.mockResolvedValue({ ideas: round('First') });
  renderCreate();
  await generateIdeas();
  fireEvent.click(screen.getByRole('button', { name: 'Change choices' }));
  expect(screen.getByLabelText('Topic')).toHaveValue('  Blood pressure basics ');
});


describe('content types', () => {
  it('can choose several, and All on its own means everything', async () => {
    projectsApi.ideas.mockResolvedValue({ ideas: round('First') });
    projectsApi.create.mockResolvedValue({ id: 9 });
    renderCreate();
    const pressed = (name) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

    fireEvent.click(screen.getByRole('button', { name: 'Reel content' }));
    fireEvent.click(screen.getByRole('button', { name: 'Video script' }));
    expect([pressed('Carousel'), pressed('Reel content'), pressed('Video script'), pressed('All')]).toEqual(['true', 'true', 'true', 'false']);
    expect(screen.getByText(/a carousel, a 30-second reel script and a video script of the length you choose, plus one caption for them all/i)).toBeInTheDocument();

    // Tapping one again leaves it out.
    fireEvent.click(screen.getByRole('button', { name: 'Carousel' }));
    expect(pressed('Carousel')).toBe('false');

    await generateIdeas();
    expect(projectsApi.ideas.mock.calls[0][0].content_types).toEqual(['Reel content', 'Video script']);
    expect(screen.getByText(/Reel content and Video script/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Accept idea' }));
    await waitFor(() => expect(projectsApi.create).toHaveBeenCalledWith(expect.objectContaining({ content_types: ['Reel content', 'Video script'] })));
  });

  it('All replaces the others, and choosing another type replaces All', () => {
    renderCreate();
    const pressed = (name) => screen.getByRole('button', { name }).getAttribute('aria-pressed');
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect([pressed('All'), pressed('Carousel')]).toEqual(['true', 'false']);
    fireEvent.click(screen.getByRole('button', { name: 'Images' }));
    expect([pressed('All'), pressed('Images')]).toEqual(['false', 'true']);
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
