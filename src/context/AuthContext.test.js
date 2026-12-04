import { fireEvent, render, screen } from '@testing-library/react';
import { authApi, usersApi } from '../api';
import { refreshSession, tokenStore } from '../api/client';
import { AuthProvider, useAuth } from './AuthContext';

jest.mock('../api', () => ({
  authApi: { logout: jest.fn() },
  usersApi: { me: jest.fn() },
}));
jest.mock('../api/client', () => {
  const actual = jest.requireActual('../api/client');
  return { ...actual, refreshSession: jest.fn() };
});

function Probe() {
  const { user, booting, logout } = useAuth();
  if (booting) return <p>Booting</p>;
  return (
    <>
      <p>{user ? `Signed in as ${user.name}` : 'Signed out'}</p>
      <button type="button" onClick={logout}>Sign out</button>
    </>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  tokenStore.clear();
  localStorage.clear();
});

test('on start the session is restored from the refresh cookie', async () => {
  refreshSession.mockImplementation(async () => {
    tokenStore.set({ access_token: 'restored', refresh_token: null });
    return 'restored';
  });
  usersApi.me.mockResolvedValue({ name: 'Dr. Rao' });
  render(<AuthProvider><Probe /></AuthProvider>);
  expect(await screen.findByText('Signed in as Dr. Rao')).toBeInTheDocument();
  expect(tokenStore.access).toBe('restored');
});

test('a 401 from the refresh on start means signed out', async () => {
  refreshSession.mockRejectedValue({ response: { status: 401 } });
  render(<AuthProvider><Probe /></AuthProvider>);
  expect(await screen.findByText('Signed out')).toBeInTheDocument();
  expect(usersApi.me).not.toHaveBeenCalled();
});

test('logout clears the in-memory token and tells the server', async () => {
  refreshSession.mockImplementation(async () => {
    tokenStore.set({ access_token: 'live-access' });
    return 'live-access';
  });
  usersApi.me.mockResolvedValue({ name: 'Dr. Rao' });
  authApi.logout.mockResolvedValue({});
  const setItem = jest.spyOn(Storage.prototype, 'setItem');
  render(<AuthProvider><Probe /></AuthProvider>);
  await screen.findByText('Signed in as Dr. Rao');

  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

  expect(authApi.logout).toHaveBeenCalledWith('live-access');
  expect(tokenStore.access).toBeNull();
  expect(screen.getByText('Signed out')).toBeInTheDocument();
  expect(setItem).not.toHaveBeenCalled();
  setItem.mockRestore();
});
