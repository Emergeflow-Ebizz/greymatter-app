import axios from 'axios';

export const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8010/api/v1';

// Sent on every request so the API knows it is talking to the browser app: on web, the
// refresh token lives in an HttpOnly cookie and never appears in a response body.
export const PLATFORM_HEADERS = { 'X-Client-Platform': 'web' };
// Required by the API on every call that relies on the refresh cookie (refresh and logout).
// A cross-site form can't add a custom header, so this stops forged requests riding the cookie.
export const CSRF_HEADERS = { 'X-CSRF-Protection': '1' };

// Earlier versions kept both tokens in localStorage. They are read once, for migration only.
const LEGACY_ACCESS_KEY = 'ms_access_token';
const LEGACY_REFRESH_KEY = 'ms_refresh_token';

// The access token is kept in memory only (gone on reload, restored from the cookie), and the
// refresh token is never stored by the app at all.
let accessToken = null;

export const tokenStore = {
  get access() {
    return accessToken;
  },
  set({ access_token }) {
    accessToken = access_token || null;
  },
  clear() {
    accessToken = null;
  },
};

function readLegacyTokens() {
  try {
    const refresh = localStorage.getItem(LEGACY_REFRESH_KEY);
    const present = refresh !== null || localStorage.getItem(LEGACY_ACCESS_KEY) !== null;
    return { present, refresh };
  } catch {
    return { present: false, refresh: null };
  }
}

function dropLegacyTokens() {
  try {
    localStorage.removeItem(LEGACY_ACCESS_KEY);
    localStorage.removeItem(LEGACY_REFRESH_KEY);
  } catch {
    // Storage blocked: nothing was stored there either.
  }
}

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json', ...PLATFORM_HEADERS },
});

client.interceptors.request.use((config) => {
  const token = tokenStore.access;
  if (token && !config.headers?.Authorization) config.headers.Authorization = `Bearer ${token}`;
  // The refresh cookie is scoped to /api/v1/auth, so only those calls need credentials.
  if (config.url?.startsWith('/auth/')) config.withCredentials = true;
  return config;
});

// One shared refresh call, so parallel 401s (and the app's start-up) don't each refresh.
let refreshing = null;

async function requestNewAccessToken() {
  const legacy = readLegacyTokens();
  try {
    // Migration: a refresh token left in localStorage by an older version is used once in
    // the body; the server answers with the cookie from then on.
    const body = legacy.refresh ? { refresh_token: legacy.refresh } : {};
    const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, body, {
      withCredentials: true,
      headers: { 'Content-Type': 'application/json', ...PLATFORM_HEADERS, ...CSRF_HEADERS },
    });
    tokenStore.set(data);
    return data.access_token;
  } finally {
    if (legacy.present) dropLegacyTokens();
  }
}

// Resolves to a fresh access token from the refresh cookie, or rejects (401: signed out).
export function refreshSession() {
  if (!refreshing) {
    refreshing = requestNewAccessToken().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    // Sign-in and refresh calls answer 401 for their own reasons; a password change is made
    // signed in, so its 401 means an expired access token like any other call.
    const isAuthCall = original?.url?.startsWith('/auth/') && original.url !== '/auth/password/change';
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        const access = await refreshSession();
        original.headers.Authorization = `Bearer ${access}`;
        return client(original);
      } catch (refreshError) {
        tokenStore.clear();
        window.dispatchEvent(new Event('ms:logout'));
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  }
);

// Turns FastAPI error bodies ({detail: string | [{msg}]}) into one readable message.
export function errorMessage(error, fallback = 'Something went wrong') {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join(', ');
  // The server answers its own errors in JSON, so this only means it couldn't be reached at all
  // (stopped, restarting, or the connection dropped mid-request).
  if (error?.code === 'ERR_NETWORK') return `Can't reach the server at ${API_BASE_URL}. Check that it's running, then reload the page to see where things stand.`;
  return error?.message || fallback;
}

export default client;
