import axios from 'axios';

export const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8010/api/v1';

const ACCESS_KEY = 'ms_access_token';
const REFRESH_KEY = 'ms_refresh_token';

export const tokenStore = {
  get access() {
    return localStorage.getItem(ACCESS_KEY);
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  set({ access_token, refresh_token }) {
    localStorage.setItem(ACCESS_KEY, access_token);
    localStorage.setItem(REFRESH_KEY, refresh_token);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

client.interceptors.request.use((config) => {
  const token = tokenStore.access;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// One shared refresh call, so parallel 401s don't each trigger their own refresh.
let refreshing = null;

async function refreshTokens() {
  const refresh_token = tokenStore.refresh;
  if (!refresh_token) throw new Error('No refresh token');
  const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, { refresh_token });
  tokenStore.set(data);
  return data.access_token;
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        refreshing = refreshing || refreshTokens();
        const access = await refreshing;
        original.headers.Authorization = `Bearer ${access}`;
        return client(original);
      } catch (refreshError) {
        tokenStore.clear();
        window.dispatchEvent(new Event('ms:logout'));
        return Promise.reject(error);
      } finally {
        refreshing = null;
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
