import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { approvalsApi, projectsApi, studioApi } from '../api';
import ProjectDetail from './ProjectDetail';

// Every API call is a mock: nothing is generated.
jest.mock('../api', () => ({
  projectsApi: {
    get: jest.fn(), setCarouselBackground: jest.fn(), regenerateAsset: jest.fn(), approveStrategy: jest.fn(), review: jest.fn(), approve: jest.fn(),
  },
  studioApi: { workspace: jest.fn(), access: jest.fn() },
  approvalsApi: { send: jest.fn() },
}));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { full_name: 'Dr Rao', plan_tier: 'PRO', email: 'rao@clinic.in' } }) }));
jest.mock('./Layout', () => ({ children }) => <div>{children}</div>);

beforeAll(() => {
  global.ResizeObserver = class { observe() {} disconnect() {} };
});

const photo = (part) => ({ image_id: 5, overlay: 35, tone: 'dark', span: 2, part });
const words = [{ heading: 'One', body: 'First' }, { heading: 'Two', body: 'Second' }];

function project(content) {
  return {
    id: 7, name: 'BP', topic: 'BP', status: 'In Review', updated_at: '2026-10-20T10:00:00Z', strategy_approved: true,
    strategy_text: 'Plan', content_type: 'Carousel', language: 'English', audience: 'Patients', tone: 'Calm', reviewed: false,
    assets: [{ id: 1, key: 'carousel', status: 'ready', content }],
  };
}

const workspace = { settings: { brand_preferences: {} }, doctor: { full_name: 'Dr Rao' }, background_images: [{ id: 5, url: '/static/bg.png', generated: true }] };

async function open(content) {
  projectsApi.get.mockResolvedValue(project(content));
  studioApi.workspace.mockResolvedValue(workspace);
  render(
    <MemoryRouter initialEntries={['/projects/7']}>
      <ToastProvider><Routes><Route path="/projects/:id" element={<ProjectDetail />} /></Routes></ToastProvider>
    </MemoryRouter>,
  );
  return screen.findByRole('radiogroup', { name: 'Carousel background' });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => window.confirm.mockRestore());

it('switching back to images brings the earlier pictures back, free and without asking', async () => {
  const onGradient = { slides: words, saved_backgrounds: [photo(0), photo(1)] };
  projectsApi.setCarouselBackground.mockResolvedValue(project({ slides: words.map((w, i) => ({ ...w, background_image: photo(i) })) }));
  const choice = await open(onGradient);

  const images = within(choice).getByRole('radio', { name: /Use images/ });
  expect(images).toHaveTextContent('The pictures these slides had · free');
  expect(within(choice).getByRole('radio', { name: /Use colour gradient/ })).toHaveAttribute('aria-checked', 'true');
  fireEvent.click(images);

  await waitFor(() => expect(projectsApi.setCarouselBackground).toHaveBeenCalledWith(7, 'restore'));
  expect(window.confirm).not.toHaveBeenCalled();
  await waitFor(() => expect(within(screen.getByRole('radiogroup', { name: 'Carousel background' }))
    .getByRole('radio', { name: /Generate images/ })).toHaveAttribute('aria-checked', 'true'));
});

it('only the regenerate button makes new pictures, after confirming the cost', async () => {
  projectsApi.setCarouselBackground.mockResolvedValue(project({ slides: words }));
  await open({ slides: words.map((w, i) => ({ ...w, background_image: photo(i) })) });

  // On images, choosing the gradient is free and asks nothing.
  fireEvent.click(screen.getByRole('radio', { name: /Use colour gradient/ }));
  await waitFor(() => expect(projectsApi.setCarouselBackground).toHaveBeenCalledWith(7, 'gradient'));
  expect(window.confirm).not.toHaveBeenCalled();
});

it('generates new pictures from the regenerate button', async () => {
  projectsApi.setCarouselBackground.mockResolvedValue(project({ slides: words }));
  await open({ slides: words.map((w, i) => ({ ...w, background_image: photo(i) })) });

  fireEvent.click(screen.getByRole('button', { name: 'Generate new background images' }));
  await waitFor(() => expect(projectsApi.setCarouselBackground).toHaveBeenCalledWith(7, 'image'));
  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('2 AI credits and 1 image'));
});

it('with no earlier pictures, choosing images generates them (after confirming)', async () => {
  window.confirm.mockReturnValue(false);
  await open({ slides: words });
  fireEvent.click(screen.getByRole('radio', { name: /Generate images/ }));
  expect(window.confirm).toHaveBeenCalled();
  expect(projectsApi.setCarouselBackground).not.toHaveBeenCalled(); // cancelled
});

it('opens the carousel full screen from the button or a slide', async () => {
  await open({ slides: words });
  fireEvent.click(await screen.findByRole('button', { name: /Full screen/ }));
  const viewer = screen.getByRole('dialog', { name: 'Carousel, full screen' });
  expect(viewer.querySelector('.carousel-fs-count')).toHaveTextContent('1 / 3'); // two slides and the closing slide
  fireEvent.click(within(viewer).getByRole('button', { name: 'Close full screen' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Open slide 2 full screen' }));
  expect(screen.getByRole('dialog', { name: 'Carousel, full screen' }).querySelector('.carousel-fs-count')).toHaveTextContent('2 / 3');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close full screen' }));

  // The carousel ends on the closing slide: the doctor's contact card and call to action.
  fireEvent.click(screen.getByRole('button', { name: 'Open the closing slide full screen' }));
  expect(screen.getByRole('dialog', { name: 'Carousel, full screen' }).querySelector('.carousel-fs-count')).toHaveTextContent('3 / 3');
  expect(screen.getAllByText('Book your consultation today').length).toBeGreaterThan(0);
});

describe('a carousel made in a designed template', () => {
  const tplSlides = [0, 1, 2, 3].map((i) => ({ heading: `T${i}`, body: '', template: { title: `T${i}`, image: i === 0 ? { image_id: 9 } : null } }));
  const tplWorkspace = (kind) => ({ ...workspace, template_layout: 'vitals', design: { background: { kind } },
    background_images: [{ id: 9, url: '/static/pic.png', generated: true }, { id: 5, url: '/static/bg.png', generated: true }] });

  async function openTemplate(content, kind = 'template') {
    projectsApi.get.mockResolvedValue({ ...project(content), template_layout: 'vitals' });
    studioApi.workspace.mockResolvedValue(tplWorkspace(kind));
    render(
      <MemoryRouter initialEntries={['/projects/7']}>
        <ToastProvider><Routes><Route path="/projects/:id" element={<ProjectDetail />} /></Routes></ToastProvider>
      </MemoryRouter>,
    );
    await screen.findByText('T0', { selector: 'h1' });
    return screen.getByRole('radiogroup', { name: 'Carousel background' });
  }

  it('draws the template and offers its design, a background image or the brand colours', async () => {
    const choice = await openTemplate({ slides: tplSlides });
    const options = within(choice).getAllByRole('radio');
    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringContaining('Template design'), expect.stringContaining('Generate background'), expect.stringContaining('Use brand colours'),
    ]);
    expect(options[0]).toHaveAttribute('aria-checked', 'true');
    // The slide's own picture is in its box.
    expect(document.querySelector('.tpl-vitals .tpl-pic-img')).toHaveAttribute('src', '/static/pic.png');

    projectsApi.setCarouselBackground.mockResolvedValue(project({ slides: tplSlides }));
    fireEvent.click(options[2]);
    await waitFor(() => expect(projectsApi.setCarouselBackground).toHaveBeenCalledWith(7, 'gradient'));
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it('goes back to the template design, and to the kept background for free', async () => {
    const onBrand = { slides: tplSlides, saved_backgrounds: [{ image_id: 5, span: 4, part: 0 }] };
    const choice = await openTemplate(onBrand, 'gradient');
    expect(within(choice).getByRole('radio', { name: /Use brand colours/ })).toHaveAttribute('aria-checked', 'true');
    projectsApi.setCarouselBackground.mockResolvedValue(project(onBrand));

    fireEvent.click(within(choice).getByRole('radio', { name: /Template design/ }));
    await waitFor(() => expect(projectsApi.setCarouselBackground).toHaveBeenCalledWith(7, 'template'));
    const image = () => within(screen.getByRole('radiogroup', { name: 'Carousel background' })).getByRole('radio', { name: /Background image/ });
    await waitFor(() => expect(image()).not.toBeDisabled());
    fireEvent.click(image());
    await waitFor(() => expect(projectsApi.setCarouselBackground).toHaveBeenLastCalledWith(7, 'restore'));
    expect(window.confirm).not.toHaveBeenCalled();
  });
});


describe('a video script', () => {
  const beats = { beats: [{ t: '0-6s', label: 'Hook', text: 'Your weight is only one number.' }] };
  const video = (assets) => ({ ...project({ slides: [] }), content_type: 'Video script', assets });

  async function openVideo(assets) {
    projectsApi.get.mockResolvedValue(video(assets));
    studioApi.workspace.mockResolvedValue(workspace);
    render(
      <MemoryRouter initialEntries={['/projects/7']}>
        <ToastProvider><Routes><Route path="/projects/:id" element={<ProjectDetail />} /></Routes></ToastProvider>
      </MemoryRouter>,
    );
    await screen.findByText('Your weight is only one number.');
  }

  it('made before captions came with scripts can add one', async () => {
    await openVideo([{ id: 1, key: 'script', status: 'ready', content: beats }]);
    projectsApi.regenerateAsset.mockResolvedValue(video([
      { id: 1, key: 'script', status: 'ready', content: beats },
      { id: 2, key: 'caption', status: 'ready', content: { caption: 'A new caption.', hashtags: ['#Health'] } },
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Add a caption · 4 credits' }));
    await waitFor(() => expect(projectsApi.regenerateAsset).toHaveBeenCalledWith(7, 'caption'));
    fireEvent.click(await screen.findByRole('tab', { name: 'Caption' }));
    expect(await screen.findByText('A new caption.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a caption · 4 credits' })).not.toBeInTheDocument();
  });

  it('shows the script and its caption side by side in tabs', async () => {
    await openVideo([
      { id: 1, key: 'script', status: 'ready', content: beats },
      { id: 2, key: 'caption', status: 'ready', content: { caption: 'Caption text.', hashtags: [] } },
    ]);
    expect(screen.getByRole('tab', { name: 'Video script' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Caption' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add a caption/ })).not.toBeInTheDocument();
  });
});

describe('approval', () => {
  const render7 = (p) => {
    projectsApi.get.mockResolvedValue(p);
    studioApi.workspace.mockResolvedValue(workspace);
    render(
      <MemoryRouter initialEntries={['/projects/7']}>
        <ToastProvider><Routes><Route path="/projects/:id" element={<ProjectDetail />} /></Routes></ToastProvider>
      </MemoryRouter>,
    );
  };

  it('has no All tab or strategy step, and opens on the carousel', async () => {
    const p = project({ slides: words });
    render7({ ...p, assets: [{ id: 2, key: 'caption', status: 'ready', content: { caption: 'Cap', hashtags: [] } }, ...p.assets] });
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Carousel', 'Caption']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText('Content strategy')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Regenerate all content/ })).not.toBeInTheDocument();
  });

  it('sends In Review content to the doctor by email', async () => {
    render7(project({ slides: words }));
    fireEvent.click(await screen.findByRole('button', { name: 'Send to doctor for approval' }));
    // The in-app approval waits behind "Skip, I'm the doctor".
    expect(screen.queryByRole('button', { name: /Approve content|Approve \(confirm/ })).not.toBeInTheDocument();
    const dialog = screen.getByRole('dialog', { name: 'Send for approval' });
    expect(within(dialog).getByText('rao@clinic.in')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Message/), { target: { value: 'Check slide 2' } });
    approvalsApi.send.mockResolvedValue({ id: 1, project_ids: [7], sent_to: 'rao@clinic.in', expires_at: '2026-11-16T00:00:00Z' });
    projectsApi.get.mockResolvedValue({
      ...project({ slides: words }), status: 'Awaiting Approval', approval_sent_to: 'rao@clinic.in', approval_requested_at: '2026-11-02T10:00:00Z',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(approvalsApi.send).toHaveBeenCalledWith([7], { email: '', message: 'Check slide 2' }));
    expect(await screen.findByText(/Sent to rao@clinic.in for approval on 2 Nov 2026/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resend' })).toBeInTheDocument();
  });

  it("can skip the email: I'm the doctor", async () => {
    render7(project({ slides: words }));
    fireEvent.click(await screen.findByRole('button', { name: "Skip, I'm the doctor" }));
    expect(screen.getByText('I have reviewed this content for clinical accuracy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve (confirm review first)' })).toBeDisabled();
  });

  it('shows the doctor\'s change request, and a sent-to fallback while awaiting approval', async () => {
    render7({ ...project({ slides: words }), status: 'Awaiting Approval', approval_sent_to: null, approval_comment: 'Fix slide 2' });
    expect(await screen.findByText('Doctor requested changes')).toBeInTheDocument();
    expect(screen.getByText('Fix slide 2')).toBeInTheDocument();
    expect(screen.getByText(/Sent to the doctor for approval/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve myself' }));
    expect(screen.getByText('I have reviewed this content for clinical accuracy')).toBeInTheDocument();
  });

  it('a draft that was never generated offers just Generate content', async () => {
    render7({ ...project({ slides: words }), status: 'Draft', strategy_approved: false, assets: [] });
    projectsApi.approveStrategy.mockResolvedValue(project({ slides: words }));
    fireEvent.click(await screen.findByRole('button', { name: 'Generate content' }));
    await waitFor(() => expect(projectsApi.approveStrategy).toHaveBeenCalledWith(7));
  });
});
