import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { authApi } from '../api';
import { ForgotPassword, ResetPassword, tokenFromHash } from './PasswordReset';

jest.mock('../api', () => ({
  authApi: { confirmPasswordReset: jest.fn(), requestPasswordReset: jest.fn() },
}));

function SignIn() {
  const location = useLocation();
  return <p>Sign-in page: {location.state?.notice}</p>;
}

const renderAt = (entry) => render(
  <MemoryRouter initialEntries={[entry]}>
    <Routes>
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/login" element={<SignIn />} />
    </Routes>
  </MemoryRouter>
);

const fill = (password, confirm = password) => {
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: password } });
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: confirm } });
  fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
};

beforeEach(() => jest.clearAllMocks());

test('tokenFromHash reads the token from the fragment', () => {
  expect(tokenFromHash('#token=abc.DEF-123')).toBe('abc.DEF-123');
  expect(tokenFromHash('')).toBe('');
  expect(tokenFromHash('#other=1')).toBe('');
});

test('the reset page sends the token from the hash with the new password, then goes to sign-in', async () => {
  authApi.confirmPasswordReset.mockResolvedValue({ status: 204 });
  renderAt('/reset-password#token=tok-from-hash');

  fill('newpass123');

  await waitFor(() => expect(authApi.confirmPasswordReset).toHaveBeenCalledWith('tok-from-hash', 'newpass123'));
  expect(await screen.findByText(/Sign-in page: Password updated/)).toBeInTheDocument();
});

test('the reset page checks the password rule and the confirmation before sending', () => {
  renderAt('/reset-password#token=tok');

  fill('password');
  expect(screen.getByText('Add at least one number to your password.')).toBeInTheDocument();

  fill('password1', 'password2');
  expect(screen.getByText(/two passwords don.t match/)).toBeInTheDocument();
  expect(authApi.confirmPasswordReset).not.toHaveBeenCalled();
});

test('an expired link says so', async () => {
  authApi.confirmPasswordReset.mockRejectedValue({ response: { status: 400, data: { detail: 'Invalid token' } } });
  renderAt('/reset-password#token=old');
  fill('newpass123');
  expect(await screen.findByText(/invalid or has expired/)).toBeInTheDocument();
});

test('without a token the reset page offers a new link', () => {
  renderAt('/reset-password');
  expect(screen.getByText(/This reset link isn.t valid/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ask for a new link' })).toHaveAttribute('href', '/forgot-password');
});

test('forgot password gives the same answer whatever the email', async () => {
  authApi.requestPasswordReset.mockResolvedValue({ status: 202 });
  renderAt('/forgot-password');
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' someone@clinic.in ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
  expect(await screen.findByText(/If an account exists for that email, we sent a link/)).toBeInTheDocument();
  expect(authApi.requestPasswordReset).toHaveBeenCalledWith('someone@clinic.in');
});
