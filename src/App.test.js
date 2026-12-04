import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('axios', () => {
  const instance = {
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  };
  // On start the app asks /auth/refresh for a session; a 401 means signed out.
  const post = jest.fn(() => Promise.reject({ response: { status: 401 } }));
  return { __esModule: true, default: { create: () => instance, post } };
});

test('shows the sign-in screen when signed out', async () => {
  localStorage.clear();
  render(<App />);
  expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
  expect(screen.getByText(/register your practice/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /forgot password/i })).toHaveAttribute('href', '/forgot-password');
});
