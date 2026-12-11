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

test('a signed-out visitor starts at sign-up step 1: name and specialty', async () => {
  localStorage.clear();
  render(<App />);
  expect(await screen.findByRole('heading', { name: /let’s make your first posts/i })).toBeInTheDocument();
  expect(screen.getByLabelText(/your name/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /cardiology/i })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /log in/i })).toHaveAttribute('href', '/login');
});
