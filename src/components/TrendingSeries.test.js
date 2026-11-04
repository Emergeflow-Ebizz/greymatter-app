import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { notificationsApi, trendingApi, weeklyPlanApi } from '../api';
import Layout from './Layout';
import WeeklyPlan from './WeeklyPlan';

// Every API call is a mock: nothing is generated or searched.
jest.mock('../api', () => ({
  notificationsApi: { list: jest.fn(), unreadCount: jest.fn(), markRead: jest.fn(), markAllRead: jest.fn() },
  trendingApi: { list: jest.fn() },
  weeklyPlanApi: { get: jest.fn(), next: jest.fn(), addTrending: jest.fn(), accept: jest.fn(), regenerate: jest.fn() },
}));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { name: 'Dr Rao', plan_tier: 'FREE' }, logout: jest.fn() }) }));

const day = (id, index, topic, extra = {}) => ({
  id, day_index: index, topic, label: topic, status: 'Suggested', project_id: null, trend_id: null,
  source_title: null, source_description: null, source_url: null, source_name: null, source_published_at: null, ...extra,
});
const thisWeek = {
  id: 1, week_start: '2026-10-05',
  days: [
    day(1, 0, 'Mon idea'), day(2, 1, 'Tue idea'), day(3, 2, 'Wed done', { status: 'Accepted' }),
    ...[3, 4, 5, 6].map((i) => day(10 + i, i, `Series ${i}`, { trend_id: 7, label: `Angle ${i}` })),
  ],
};
const nextWeek = { id: 2, week_start: '2026-10-12', days: [0, 1, 2].map((i) => day(20 + i, i, `Next ${i}`, { trend_id: 7, label: `Angle n${i}` })) };

beforeEach(() => {
  jest.clearAllMocks();
  Object.values(notificationsApi).forEach((fn) => fn.mockResolvedValue ? fn.mockResolvedValue([]) : null);
  notificationsApi.unreadCount?.mockResolvedValue({ count: 0 });
  weeklyPlanApi.get.mockResolvedValue(thisWeek);
  weeklyPlanApi.next.mockResolvedValue(nextWeek);
});

it('picking a trend plans its seven days and opens the weekly plan', async () => {
  trendingApi.list.mockResolvedValue([
    { id: 7, topic: 'Heart attacks in under-40s', genre: 'The Hindu', growth: 'Oct 6', description: 'A review.', rank: 0, hot: true, selected: false },
    { id: 8, topic: 'Salt and blood pressure', genre: 'NDTV', growth: null, description: null, rank: 1, hot: false, selected: true },
  ]);
  weeklyPlanApi.addTrending.mockResolvedValue({
    plan: thisWeek, next_week: nextWeek, already_planned: false, day_id: 13,
    planned: [
      { id: 13, date: '2026-10-08', day_index: 3, topic: 'Series 3', label: 'Angle 3' },
      { id: 22, date: '2026-10-14', day_index: 2, topic: 'Next 2', label: 'Angle n2' },
    ],
  });
  localStorage.setItem('ms_week_swaps_1', JSON.stringify({ 13: 0 })); // an old local swap on this plan

  render(
    <MemoryRouter initialEntries={['/home']}>
      <ToastProvider>
        <Routes>
          <Route path="/home" element={<Layout title="Home"><p>home</p></Layout>} />
          <Route path="/weekly-plan" element={<p>weekly plan page</p>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getAllByRole('button', { name: 'Trending topics' })[0]);
  const dialog = await screen.findByRole('dialog', { name: 'Trending topics' });
  expect(within(dialog).getByText(/plan the next 7 open days around it/)).toBeInTheDocument();
  const row = (await within(dialog).findByText('Heart attacks in under-40s')).closest('button');
  // The hottest topic is tagged, and one already in the plan shows as added.
  expect(within(row).getByText('Hot')).toBeInTheDocument();
  expect(within(dialog).getByText('Added to plan')).toBeInTheDocument();
  const use = within(dialog).getByRole('button', { name: 'Use this topic' });
  expect(use).toBeDisabled();

  // Clicking a row only selects it; the footer button plans it.
  fireEvent.click(row);
  expect(row).toHaveClass('on');
  expect(row).toHaveAttribute('aria-pressed', 'true');
  expect(weeklyPlanApi.addTrending).not.toHaveBeenCalled();
  fireEvent.click(use);
  // The usual loader shows while the series is written and planned.
  expect(await screen.findByText('Planning your week…')).toBeInTheDocument();

  await waitFor(() => expect(weeklyPlanApi.addTrending).toHaveBeenCalledWith(7));
  expect(await screen.findByText('weekly plan page')).toBeInTheDocument();
  expect(await screen.findByText(/Planned 2 days on "Heart attacks in under-40s": Thu 8 Oct to Wed 14 Oct\./)).toBeInTheDocument();
  expect(localStorage.getItem('ms_week_swaps_1')).toBeNull(); // the server's order wins
});

it('the weekly plan continues into next week with the same cards after a divider', async () => {
  render(
    <MemoryRouter initialEntries={['/weekly-plan']}>
      <ToastProvider><Routes><Route path="/weekly-plan" element={<WeeklyPlan />} /></Routes></ToastProvider>
    </MemoryRouter>,
  );
  expect(await screen.findByText('Series · Angle 4')).toBeInTheDocument();
  expect(screen.queryByText('Series · Mon idea')).not.toBeInTheDocument();
  const divider = screen.getByRole('separator', { name: 'Next week' });
  expect(divider).toHaveTextContent(/Next week · 12.18 October/);
  // Next week's days are ordinary day cards, after the divider.
  const next = screen.getByText('Next 2').closest('section');
  expect(next).toHaveClass('day-card');
  expect(within(next).getByText('Series · Angle n2')).toBeInTheDocument();
  expect(divider.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getAllByRole('button', { name: 'Accept idea' })).toHaveLength(9);

  // Acting on a next-week day updates next week, not this week.
  weeklyPlanApi.regenerate.mockResolvedValue({ ...nextWeek, days: nextWeek.days.map((d) => (d.id === 22 ? { ...d, topic: 'Fresh 2' } : d)) });
  fireEvent.click(within(next).getByRole('button', { name: 'Regenerate' }));
  expect(await screen.findByText('Fresh 2')).toBeInTheDocument();
  expect(screen.getByText('Mon idea')).toBeInTheDocument();
});

it('without a series next week, there is no next-week section', async () => {
  weeklyPlanApi.next.mockResolvedValue(null);
  render(
    <MemoryRouter initialEntries={['/weekly-plan']}>
      <ToastProvider><Routes><Route path="/weekly-plan" element={<WeeklyPlan />} /></Routes></ToastProvider>
    </MemoryRouter>,
  );
  await screen.findByText('Mon idea');
  expect(screen.queryByRole('separator', { name: 'Next week' })).not.toBeInTheDocument();
});
