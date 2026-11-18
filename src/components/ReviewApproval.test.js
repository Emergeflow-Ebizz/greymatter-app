import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { approvalsApi } from '../api';
import ReviewApproval from './ReviewApproval';

// The public page behind an approval email. Every API call is a mock.
jest.mock('../api', () => ({ approvalsApi: { review: { get: jest.fn(), decide: jest.fn() } } }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

beforeAll(() => {
  global.ResizeObserver = class { observe() {} disconnect() {} };
});
beforeEach(() => jest.clearAllMocks());

const doctor = { name: 'Dr. Kavya Rao', specialization: 'Cardiology', phone: '+91 98200 00000', reception_phone: '+91 22 2640 0000' };
const workspace = {
  settings: { brand_preferences: {} }, doctor, background_images: [],
  design: { background: { kind: 'template' }, text_color: 'auto', font_family: 'Sora', font_size: 27, photo_position: 'bl', logo_position: 'br' },
};
const project = (id, name, assets) => ({ id, name, topic: name, status: 'Awaiting Approval', language: 'English', content_types: ['Carousel'], assets });
const carousel = { id: 1, key: 'carousel', status: 'ready', content: { slides: [{ heading: 'Know your BP', body: 'Check it' }] } };
const reel = { id: 2, key: 'reel', status: 'ready', content: { beats: [{ t: '0-5s', label: 'Hook', text: 'Your heart works hard.' }] } };
const review = (items) => ({ doctor, message: 'Please check these', expires_at: '2026-11-16T00:00:00Z', items });

const open = () => render(
  <MemoryRouter initialEntries={['/review/abc']}>
    <ToastProvider><Routes><Route path="/review/:token" element={<ReviewApproval />} /></Routes></ToastProvider>
  </MemoryRouter>,
);

it('shows each project as on the project page and sends the decisions', async () => {
  approvalsApi.review.get.mockResolvedValue(review([
    { project: project(7, 'BP basics', [carousel]), workspace, decision: 'pending', comment: null },
    { project: project(8, 'Heart reel', [reel]), workspace: null, decision: 'pending', comment: null },
  ]));
  open();
  expect(await screen.findByText('Review 2 pieces of content')).toBeInTheDocument();
  expect(approvalsApi.review.get).toHaveBeenCalledWith('abc');
  expect(screen.getByText(/Please check these/)).toBeInTheDocument();
  expect(screen.getByText('Your heart works hard.')).toBeInTheDocument();
  // The carousel ends on its closing slide, with the clinic's contact number, never the doctor's own.
  expect(screen.getAllByText('Book your consultation today').length).toBeGreaterThan(0);
  expect(screen.getAllByText('+91 22 2640 0000').length).toBeGreaterThan(0);
  expect(screen.queryByText('+91 98200 00000')).not.toBeInTheDocument();

  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Decision for BP basics' })).getByRole('radio', { name: 'Approve' }));
  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Decision for Heart reel' })).getByRole('radio', { name: 'Request changes' }));
  const submit = screen.getByRole('button', { name: 'Submit decisions' });
  expect(submit).toBeDisabled(); // a change request needs a comment
  fireEvent.change(screen.getByLabelText('What should change?'), { target: { value: 'Shorter hook' } });

  approvalsApi.review.decide.mockResolvedValue(review([
    { project: project(7, 'BP basics', [carousel]), workspace, decision: 'approved', comment: null },
    { project: project(8, 'Heart reel', [reel]), workspace: null, decision: 'changes_requested', comment: 'Shorter hook' },
  ]));
  fireEvent.click(submit);
  await waitFor(() => expect(approvalsApi.review.decide).toHaveBeenCalledWith('abc', [
    { project_id: 7, approved: true },
    { project_id: 8, approved: false, comment: 'Shorter hook' },
  ]));
  expect(await screen.findByText('Thank you. Your decisions have been sent.')).toBeInTheDocument();
  expect(screen.getByText('Approved')).toBeInTheDocument();
  expect(screen.getByText('Changes requested')).toBeInTheDocument();
});

it('says when the link has expired', async () => {
  approvalsApi.review.get.mockRejectedValue({ response: { status: 410, data: { detail: 'Expired' } } });
  open();
  expect(await screen.findByText('This review link has expired')).toBeInTheDocument();
});

it('says when the link is not valid', async () => {
  approvalsApi.review.get.mockRejectedValue({ response: { status: 404, data: { detail: 'Not found' } } });
  open();
  expect(await screen.findByText("This review link isn't valid")).toBeInTheDocument();
});

it('shows content that was already decided without asking again', async () => {
  approvalsApi.review.get.mockResolvedValue(review([
    { project: project(8, 'Heart reel', [reel]), workspace: null, decision: 'approved', comment: null },
  ]));
  open();
  expect(await screen.findByText('Every item here has already been decided. Thank you.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Submit decisions' })).not.toBeInTheDocument();
});
