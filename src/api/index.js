import client from './client';

// Dev only: generated data instead of the API (see .env.example).
export const MOCK = import.meta.env.DEV && import.meta.env.VITE_ADMIN_MOCK === 'true';

const data = (promise) => promise.then((res) => res.data);

// Endpoints this portal uses. The /admin ones must reject tokens of non-admin accounts.
//
//   POST  /auth/login                     -> { access_token, refresh_token }
//   GET   /users/me                       -> { ..., role: "admin" }
//   GET   /admin/users?search&is_active&plan_tier&page&page_size
//         -> { items: [user], total }
//   GET   /admin/users/{id}               -> user, plus credits_used/limit and images_used/limit
//   PATCH /admin/users/{id}  { is_active?, plan_tier? } -> user
//   GET   /admin/ai-usage?days&user_id
//         -> { totals, by_feature: [{feature, ...}], by_model: [{model, ...}],
//              top_users: [{user_id, name, email, ...}], recent: [call] }
//
// Usage rows carry calls, input_tokens, output_tokens, images, cost_usd and errors.
// A call is one request to the AI provider:
//   { id, created_at, user_id, user_name, feature, operation, model,
//     input_tokens, output_tokens, images, cost_usd, latency_ms, status: "success" | "error" }
const live = {
  login: (email, password) =>
    data(client.post('/auth/login', { email, password, device_label: 'Admin portal' })),
  me: () => data(client.get('/users/me')),
  users: (params) => data(client.get('/admin/users', { params })),
  user: (id) => data(client.get(`/admin/users/${id}`)),
  updateUser: (id, fields) => data(client.patch(`/admin/users/${id}`, fields)),
  aiUsage: (params) => data(client.get('/admin/ai-usage', { params })),
};

// Loaded on first use, so production builds don't include the mock at all.
const mockCall = (name) => (...args) => import('./mock').then((m) => m.default[name](...args));

export const api = MOCK ? Object.fromEntries(Object.keys(live).map((name) => [name, mockCall(name)])) : live;
