import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Onboarding from './Onboarding';
import { authApi, placesApi, settingsApi, usersApi } from '../api';
import { useAuth } from '../context/AuthContext';

jest.mock('../api', () => ({
  authApi: { register: jest.fn(), resendRegistrationCode: jest.fn() },
  placesApi: { search: jest.fn() },
  settingsApi: { get: jest.fn(), update: jest.fn() },
  usersApi: { update: jest.fn(), uploadPhoto: jest.fn(), uploadLogo: jest.fn(), completeOnboarding: jest.fn() },
}));
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));

let auth;
function renderFlow() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<Onboarding />} />
        <Route path="/home" element={<p>Home page</p>} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  auth = {
    user: null,
    booting: false,
    verifyRegistration: jest.fn(),
    refreshUser: jest.fn().mockResolvedValue({}),
  };
  useAuth.mockImplementation(() => auth);
});

test('steps 1 to 3: name and specialty, email and mobile, then the emailed code', async () => {
  authApi.register.mockResolvedValue({ challenge_id: 'c1', email_hint: 'a***@clinic.in', expires_in: 600, resend_after: 60 });
  auth.verifyRegistration.mockImplementation(async () => {
    auth = { ...auth, user: { name: 'Dr. Ananya Mehta', email: 'ananya@clinic.in', specialization: 'Cardiology', phone: '+91 98200 12345', onboarding_completed_at: null } };
  });
  renderFlow();

  const next = screen.getByRole('button', { name: /show my posts/i });
  expect(next).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Dr. Ananya Mehta' } });
  fireEvent.click(screen.getByRole('button', { name: /cardiology/i }));
  expect(screen.getByRole('button', { name: /cardiology/i })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(next);

  expect(await screen.findByRole('heading', { name: /these posts are yours, dr\. mehta/i })).toBeInTheDocument();
  expect(screen.getByText(/your feed preview · cardiology/i)).toBeInTheDocument();
  const send = screen.getByRole('button', { name: /send code/i });
  fireEvent.change(screen.getByLabelText(/work email/i), { target: { value: 'ananya@clinic.in' } });
  fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '9820012345' } });
  expect(screen.getByLabelText(/mobile number/i)).toHaveValue('98200 12345');
  expect(send).toBeEnabled();
  fireEvent.click(send);

  await screen.findByRole('heading', { name: /check your inbox/i });
  expect(authApi.register).toHaveBeenCalledWith({
    name: 'Dr. Ananya Mehta', email: 'ananya@clinic.in', phone: '+91 98200 12345', specialization: 'Cardiology',
  });
  expect(screen.getByText(/resend code in 1:00/i)).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText(/verification code/i), { target: { value: '12a3456' } });
  expect(screen.getByLabelText(/verification code/i)).toHaveValue('123456');
  fireEvent.click(screen.getByRole('button', { name: /verify and continue/i }));
  await waitFor(() => expect(auth.verifyRegistration).toHaveBeenCalledWith('c1', '123456'));
  expect(await screen.findByRole('heading', { name: /where do you practise/i })).toBeInTheDocument();
});

test('a signed-in account that has not finished resumes at the clinic step and finishes', async () => {
  auth.user = {
    name: 'Dr. Ananya Mehta', email: 'ananya@clinic.in', specialization: 'Obstetrics & Gynaecology (OB-GYN)',
    phone: '+91 98200 12345', onboarding_completed_at: null,
  };
  placesApi.search.mockResolvedValue({
    available: true,
    results: [{ id: 'p1', name: 'Mumbai Heart Clinic', address: 'Hill Road, Bandra West, Mumbai 400050', phone: '22 2640 0000' }],
  });
  usersApi.update.mockResolvedValue({});
  usersApi.completeOnboarding.mockResolvedValue({});
  renderFlow();

  expect(await screen.findByRole('heading', { name: /where do you practise/i })).toBeInTheDocument();
  expect(screen.getByText(/your feed preview · gynaecology/i)).toBeInTheDocument();
  jest.useFakeTimers();
  fireEvent.change(screen.getByLabelText(/clinic name/i), { target: { value: 'Mumbai Heart' } });
  await act(async () => { jest.advanceTimersByTime(400); });
  jest.useRealTimers();
  fireEvent.click(await screen.findByRole('button', { name: /mumbai heart clinic/i }));
  expect(screen.getByText(/found on google/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/clinic address/i)).toHaveValue('Hill Road, Bandra West, Mumbai 400050');
  fireEvent.click(screen.getByRole('button', { name: /^continue$/i }));

  await screen.findByRole('heading', { name: /make it look like your clinic/i });
  expect(usersApi.update).toHaveBeenCalledWith({
    clinic_name: 'Mumbai Heart Clinic', clinic_address: 'Hill Road, Bandra West, Mumbai 400050',
    reception_phone: '+91 22 2640 0000', reception_email: null,
  });
  const enter = screen.getByRole('button', { name: /let me in/i });
  expect(enter).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/i agree to the privacy policy/i));
  fireEvent.click(enter);
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(usersApi.completeOnboarding).toHaveBeenCalled();
  expect(usersApi.uploadPhoto).not.toHaveBeenCalled();
  expect(settingsApi.update).not.toHaveBeenCalled();
});

test('no Google results: the doctor types the clinic in', async () => {
  auth.user = { name: 'Dr. A B', email: 'a@b.in', specialization: 'Neurology', phone: '+91 98200 12345', onboarding_completed_at: null };
  placesApi.search.mockResolvedValue({ available: false, results: [] });
  renderFlow();
  await screen.findByRole('heading', { name: /where do you practise/i });
  expect(screen.getByText(/your feed preview · neurology/i)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/clinic name/i), { target: { value: 'Small Clinic' } });
  const manual = await screen.findByRole('button', { name: /enter details yourself/i }, { timeout: 2000 });
  expect(screen.queryByText(/results from google/i)).not.toBeInTheDocument();
  fireEvent.click(manual);
  expect(screen.getByLabelText(/clinic address/i)).toHaveValue('');
  expect(screen.queryByText(/found on google/i)).not.toBeInTheDocument();
});

test('a finished account goes to Home', () => {
  auth.user = { name: 'Dr. A', onboarding_completed_at: '2026-12-01T00:00:00Z' };
  renderFlow();
  expect(screen.getByText('Home page')).toBeInTheDocument();
});
