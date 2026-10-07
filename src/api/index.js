import client from './client';

const data = (promise) => promise.then((res) => res.data);

export const authApi = {
  login: (email, password) =>
    data(client.post('/auth/login', { email, password, device_label: 'Web browser' })),
  register: (payload) => data(client.post('/auth/register', payload)),
};

const fileForm = (file) => {
  const form = new FormData();
  form.append('file', file);
  return form;
};

export const usersApi = {
  me: () => data(client.get('/users/me')),
  update: (fields) => data(client.patch('/users/me', fields)),
  uploadPhoto: (file) => data(client.post('/users/me/photo', fileForm(file))),
  uploadLogo: (file) => data(client.post('/users/me/logo', fileForm(file))),
  updateSecurity: (fields) => data(client.patch('/users/me/security', fields)),
  sessions: () => data(client.get('/users/me/sessions')),
  revokeSession: (id) => client.delete(`/users/me/sessions/${id}`),
};

export const plansApi = {
  list: () => data(client.get('/plans')),
  usage: () => data(client.get('/plans/usage')),
  checkout: (target_tier) => data(client.post('/billing/checkout', { target_tier })),
};

export const weeklyPlanApi = {
  get: () => data(client.get('/weekly-plan')),
  accept: (dayId) => data(client.post(`/weekly-plan/days/${dayId}/accept`)),
  regenerate: (dayId) => data(client.post(`/weekly-plan/days/${dayId}/regenerate`)),
};

export const projectsApi = {
  list: (status) =>
    data(client.get('/projects', { params: status ? { status_filter: status } : {} })),
  get: (id) => data(client.get(`/projects/${id}`)),
  create: (payload) => data(client.post('/projects', payload)),
  update: (id, fields) => data(client.patch(`/projects/${id}`, fields)),
  updateAsset: (id, key, content) => data(client.patch(`/projects/${id}/assets/${key}`, { content })),
  approveStrategy: (id) => data(client.post(`/projects/${id}/strategy/approve`)),
  regenerateAsset: (id, key) => data(client.post(`/projects/${id}/assets/${key}/regenerate`)),
  review: (id, reviewed = true) => data(client.post(`/projects/${id}/review`, { reviewed })),
  approve: (id) => data(client.post(`/projects/${id}/approve`)),
  export: (id, destinations) => data(client.post(`/projects/${id}/export`, { destinations })),
};

export const templatesApi = {
  list: () => data(client.get('/templates')),
};

export const trendingApi = {
  list: () => data(client.get('/trending')),
};

export const notificationsApi = {
  list: () => data(client.get('/notifications')),
  markRead: (id) => data(client.post(`/notifications/${id}/read`)),
  settings: () => data(client.get('/notifications/settings')),
  updateSettings: (fields) => data(client.patch('/notifications/settings', fields)),
};

export const settingsApi = {
  get: () => data(client.get('/settings')),
  update: (fields) => data(client.patch('/settings', fields)),
};
