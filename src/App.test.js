import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('axios', () => {
  const instance = {
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  };
  return { __esModule: true, default: { create: () => instance, post: jest.fn() } };
});

test('shows the sign-in screen when signed out', () => {
  localStorage.clear();
  render(<App />);
  expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  expect(screen.getByText(/register your practice/i)).toBeInTheDocument();
});
