import axios, { AxiosError } from 'axios';
import client, { refreshSession, tokenStore } from './client';
import { authApi } from './index';

// Answers the client's requests in place of the network: `handler(config)` returns
// [status, data]. Anything 400 or above rejects the way axios does.
function answerWith(handler) {
  const seen = [];
  client.defaults.adapter = async (config) => {
    seen.push(config);
    const [status, data] = handler(config);
    const response = { status, data, headers: {}, config, request: {} };
    if (status >= 400) throw new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, {}, response);
    return response;
  };
  return seen;
}

const header = (config, name) => (config.headers.get ? config.headers.get(name) : config.headers[name]);

let setItem;
beforeEach(() => {
  localStorage.clear();
  tokenStore.clear();
  setItem = jest.spyOn(Storage.prototype, 'setItem');
});
afterEach(() => {
  jest.restoreAllMocks();
});

test('a 401 refreshes once from the cookie and retries with the new access token, never storing tokens', async () => {
  tokenStore.set({ access_token: 'old-access', refresh_token: 'should-be-ignored' });
  const refresh = jest.spyOn(axios, 'post').mockResolvedValue({
    data: { access_token: 'new-access', refresh_token: null, doctor: {} },
  });
  const seen = answerWith((config) => (header(config, 'Authorization') === 'Bearer new-access' ? [200, { ok: config.url }] : [401, { detail: 'expired' }]));

  const [a, b] = await Promise.all([client.get('/users/me'), client.get('/projects')]);

  expect(a.data).toEqual({ ok: '/users/me' });
  expect(b.data).toEqual({ ok: '/projects' });
  // Both 401s shared one refresh.
  expect(refresh).toHaveBeenCalledTimes(1);
  const [url, body, config] = refresh.mock.calls[0];
  expect(url).toMatch(/\/auth\/refresh$/);
  expect(body).toEqual({});
  expect(config.withCredentials).toBe(true);
  expect(config.headers).toMatchObject({ 'X-CSRF-Protection': '1', 'X-Client-Platform': 'web' });

  expect(tokenStore.access).toBe('new-access');
  expect(tokenStore.refresh).toBeUndefined();
  expect(seen.every((c) => header(c, 'X-Client-Platform') === 'web')).toBe(true);
  expect(setItem).not.toHaveBeenCalled();
  expect(localStorage.length).toBe(0);
});

test('a failed refresh signs out: tokens cleared and ms:logout fired', async () => {
  tokenStore.set({ access_token: 'old-access' });
  jest.spyOn(axios, 'post').mockRejectedValue(new AxiosError('401', 'ERR_BAD_REQUEST', {}, {}, { status: 401, data: {} }));
  answerWith(() => [401, { detail: 'expired' }]);
  const onLogout = jest.fn();
  window.addEventListener('ms:logout', onLogout);

  await expect(client.get('/users/me')).rejects.toMatchObject({ response: { status: 401 } });

  window.removeEventListener('ms:logout', onLogout);
  expect(onLogout).toHaveBeenCalledTimes(1);
  expect(tokenStore.access).toBeNull();
});

test('auth calls send credentials and the platform header', async () => {
  const seen = answerWith(() => [200, { access_token: 'a', refresh_token: null }]);
  await authApi.login('a@b.in', 'secret123');
  expect(seen[0].withCredentials).toBe(true);
  expect(header(seen[0], 'X-Client-Platform')).toBe('web');
});

describe('migration from an older version', () => {
  test('a stored refresh token is used once, then both old keys are deleted', async () => {
    localStorage.setItem('ms_access_token', 'legacy-access');
    localStorage.setItem('ms_refresh_token', 'legacy-refresh');
    setItem.mockClear();
    const refresh = jest.spyOn(axios, 'post').mockResolvedValue({ data: { access_token: 'fresh', refresh_token: null } });

    await expect(refreshSession()).resolves.toBe('fresh');

    expect(refresh.mock.calls[0][1]).toEqual({ refresh_token: 'legacy-refresh' });
    expect(refresh.mock.calls[0][2].headers).toMatchObject({ 'X-CSRF-Protection': '1' });
    expect(localStorage.getItem('ms_access_token')).toBeNull();
    expect(localStorage.getItem('ms_refresh_token')).toBeNull();
    expect(setItem).not.toHaveBeenCalled();

    // The next refresh relies on the cookie alone.
    await refreshSession();
    expect(refresh.mock.calls[1][1]).toEqual({});
  });

  test('the old keys are deleted even when the refresh fails', async () => {
    localStorage.setItem('ms_access_token', 'legacy-access');
    localStorage.setItem('ms_refresh_token', 'legacy-refresh');
    jest.spyOn(axios, 'post').mockRejectedValue(new AxiosError('401', 'ERR_BAD_REQUEST', {}, {}, { status: 401, data: {} }));

    await expect(refreshSession()).rejects.toBeTruthy();

    expect(localStorage.getItem('ms_access_token')).toBeNull();
    expect(localStorage.getItem('ms_refresh_token')).toBeNull();
    expect(tokenStore.access).toBeNull();
  });
});

test('logout posts an empty body with the access token, the CSRF header and credentials', async () => {
  const seen = answerWith(() => [204, '']);
  await authApi.logout('the-access');
  const [config] = seen;
  expect(config.url).toBe('/auth/logout');
  expect(config.method).toBe('post');
  expect(config.withCredentials).toBe(true);
  expect(config.data).toBeUndefined();
  expect(header(config, 'Authorization')).toBe('Bearer the-access');
  expect(header(config, 'X-CSRF-Protection')).toBe('1');
});
