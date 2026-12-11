import axios from 'axios';
import client, { API_BASE_URL, CSRF_HEADERS, PLATFORM_HEADERS } from './client';

const data = (promise) => promise.then((res) => res.data);

// The week's plan and trending topics are built once, by the first request; the others are
// told 503 "still being prepared" after a short wait. Ask again a few times before giving up.
const BUSY_RETRIES = 8;
const BUSY_PAUSE_MS = 3000;
async function whileBusy(request, retries = BUSY_RETRIES) {
  try {
    return await request();
  } catch (err) {
    if (err?.response?.status !== 503 || retries <= 0) throw err;
    await new Promise((resolve) => setTimeout(resolve, BUSY_PAUSE_MS));
    return whileBusy(request, retries - 1);
  }
}

export const authApi = {
  login: (email, password) =>
    data(client.post('/auth/login', { email, password, device_label: 'Web browser' })),
  // Sign-up is two steps: the form emails a 6-digit code (-> {challenge_id, email_hint, ...}),
  // and the account is created, signed in, only once the code verifies.
  register: (payload) => data(client.post('/auth/register', { ...payload, device_label: 'Web browser' })),
  verifyRegistration: (challengeId, code) => data(client.post('/auth/register/verify', { challenge_id: challengeId, code })),
  resendRegistrationCode: (challengeId) => data(client.post('/auth/register/resend', { challenge_id: challengeId })),
  // Two-factor sign-in: /auth/login answers 401 {code: "two_factor_required", challenge_id, ...}
  // and the emailed code is exchanged for tokens here.
  verifyLogin: (challengeId, code) => data(client.post('/auth/login/verify', { challenge_id: challengeId, code })),
  resendLoginCode: (challengeId) => data(client.post('/auth/login/resend', { challenge_id: challengeId })),
  // Passwordless sign-in: emails a 6-digit code (-> {challenge_id, email_hint, expires_in,
  // resend_after}); verifyLogin and resendLoginCode finish it. The answer is the same whether
  // or not the email has an account.
  requestLoginCode: (email) => data(client.post('/auth/login/code', { email, device_label: 'Web browser' })),
  // Ends this browser's session on the server: the server revokes the refresh cookie's
  // session and clears the cookie. The access token is passed in, not read by the
  // interceptor: axios runs request interceptors asynchronously, by which point sign-out has
  // already cleared it from memory.
  logout: (access) =>
    client.post('/auth/logout', undefined, {
      withCredentials: true,
      headers: { ...CSRF_HEADERS, ...(access ? { Authorization: `Bearer ${access}` } : {}) },
    }),
  // Signed in: other sessions are signed out. 403 code "reauth_required" if the current
  // password is wrong, 422 if the new one breaks the password rule.
  changePassword: (currentPassword, newPassword) =>
    client.post('/auth/password/change', { current_password: currentPassword, new_password: newPassword }),
  // Always 202, whether or not an account has that email.
  requestPasswordReset: (email) => client.post('/auth/password/reset', { email }),
  // The token from the emailed link's fragment; 400 if it is wrong or expired.
  confirmPasswordReset: (token, newPassword) =>
    client.post('/auth/password/reset/confirm', { token, new_password: newPassword }),
};

const fileForm = (file) => {
  const form = new FormData();
  form.append('file', file);
  return form;
};

// The client's default Content-Type is JSON, and under that header axios converts a
// FormData body to JSON - silently dropping the file. A multipart header keeps the
// FormData intact and lets the browser add the boundary itself.
const postFile = (url, file) =>
  data(client.post(url, fileForm(file), { headers: { 'Content-Type': 'multipart/form-data' } }));

export const usersApi = {
  me: () => data(client.get('/users/me')),
  update: (fields) => data(client.patch('/users/me', fields)),
  uploadPhoto: (file) => postFile('/users/me/photo', file),
  uploadLogo: (file) => postFile('/users/me/logo', file),
  // The sign-up flow's last step: records the privacy consent and marks the sign-up finished.
  completeOnboarding: () => data(client.post('/users/me/onboarding', { privacy_consent: true })),
  updateSecurity: (fields) => data(client.patch('/users/me/security', fields)),
  sessions: () => data(client.get('/users/me/sessions')),
  revokeSession: (id) => client.delete(`/users/me/sessions/${id}`),
};

// The sign-up flow's clinic search (Google Places). {available: false} when it isn't set up.
export const placesApi = {
  search: (q) => data(client.get('/places/search', { params: { q } })),
};

export const plansApi = {
  list: () => data(client.get('/plans')),
  usage: () => data(client.get('/plans/usage')),
  checkout: (target_tier) => data(client.post('/billing/checkout', { target_tier })),
};

export const weeklyPlanApi = {
  get: () => whileBusy(() => data(client.get('/weekly-plan'))),
  accept: (dayId) => data(client.post(`/weekly-plan/days/${dayId}/accept`)),
  regenerate: (dayId) => data(client.post(`/weekly-plan/days/${dayId}/regenerate`)),
  // A 7-day series on the trend from the next open day (2 credits)
  // -> {plan, day_id, already_planned, planned: [{id, date, day_index, topic, label}], next_week}.
  addTrending: (trendingId) => data(client.post(`/weekly-plan/trending/${trendingId}`)),
  // Next week's plan as it stands (a series' days), or null.
  next: () => data(client.get('/weekly-plan/next')),
};

export const projectsApi = {
  list: (status) =>
    data(client.get('/projects', { params: status ? { status_filter: status } : {} })),
  get: (id) => data(client.get(`/projects/${id}`)),
  create: (payload) => data(client.post('/projects', payload)),
  // The create page, saved as the doctor goes: {step, topic, content_types, language,
  // audience, tone, state} -> the Draft project holding it (draft_state).
  saveDraft: (id, draft) => data(id ? client.put(`/projects/drafts/${id}`, draft) : client.post('/projects/drafts', draft)),
  // The create page's five ideas ({title, hook, plan}) for its choices, before any project
  // exists. Refine adds `details` and the titles already shown as `previous`.
  ideas: (choices) => data(client.post('/projects/ideas', choices)),
  // Refine one idea: {...choices, idea, details} -> {idea}, that idea rewritten (the others stay).
  refineIdea: (body) => data(client.post('/projects/ideas/refine', body)),
  uploadReferenceImage: (id, file) => postFile(`/projects/${id}/reference-images`, file),
  update: (id, fields) => data(client.patch(`/projects/${id}`, fields)),
  updateAsset: (id, key, content) => data(client.patch(`/projects/${id}/assets/${key}`, { content })),
  approveStrategy: (id) => data(client.post(`/projects/${id}/strategy/approve`)),
  regenerateAsset: (id, key) => data(client.post(`/projects/${id}/assets/${key}/regenerate`)),
  // "Expand on this idea" on a reel or video script: every line kept, a few sentences added (2 credits).
  expandAsset: (id, key) => data(client.post(`/projects/${id}/assets/${key}/expand`)),
  // Carousel background: 'image' = fresh AI backgrounds (credits), 'gradient' = the brand gradient (free),
  // 'restore' = back to the pictures the slides had before the gradient (free).
  setCarouselBackground: (id, mode) => data(client.post(`/projects/${id}/carousel/background`, { mode })),
  review: (id, reviewed = true) => data(client.post(`/projects/${id}/review`, { reviewed })),
  approve: (id) => data(client.post(`/projects/${id}/approve`)),
  export: (id, destinations) => data(client.post(`/projects/${id}/export`, { destinations })),
};

// The Content Studio is web-only: `access` says whether this session may open it (and what
// to tell the doctor if not); `workspace` 403s with code "web_only" for non-web sessions.
export const studioApi = {
  access: () => data(client.get('/studio/access')),
  // A designed template: a new picture for one slide's picture box (credits) -> {workspace, image}.
  regeneratePicture: (projectId, language, slides, slideIndex) =>
    data(client.post(`/studio/projects/${projectId}/pictures/regenerate`, { language, slides, slide_index: slideIndex })),
  workspace: (projectId) => data(client.get(`/studio/projects/${projectId}`)),
  // Auto-save: {language, slides, caption, hashtags, design, template_id} -> workspace.
  save: (projectId, body) => data(client.put(`/studio/projects/${projectId}`, body)),
  // Generate the carousel natively in `language` (PRO, credits) -> workspace.
  createVariant: (projectId, language) => data(client.post(`/studio/projects/${projectId}/variants`, { language })),
  // A new caption (credits) -> workspace. `keywords`: the doctor's English search keywords to
  // write it around; left out, the ones from their profile.
  regenerateCaption: (projectId, language, keywords) =>
    data(client.post(`/studio/projects/${projectId}/caption/regenerate`, { language, keywords })),
  // Background photo library (PNG/JPEG/WEBP, 5MB) -> workspace. Slides use one by id on save.
  uploadBackground: (projectId, file) => postFile(`/studio/projects/${projectId}/background-images`, file),
  deleteBackground: (projectId, imageId) => data(client.delete(`/studio/projects/${projectId}/background-images/${imageId}`)),
  // New AI backgrounds for the draft's slides (credits) -> {workspace, slide_backgrounds}; Save applies them.
  regenerateBackgrounds: (projectId, language, slides) =>
    data(client.post(`/studio/projects/${projectId}/backgrounds/regenerate`, { language, slides })),
};

export const templatesApi = {
  list: () => data(client.get('/templates')),
};

export const trendingApi = {
  list: () => whileBusy(() => data(client.get('/trending'))),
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

// Doctor approval by email. `send` (signed in) emails one link for several In Review projects:
// {project_ids, email?, message?} -> {id, project_ids, sent_to, expires_at}.
// `review` is the public page behind that link: a plain axios call with no sign-in header, no
// cookies and none of the client's refresh / sign-out handling (the reviewer isn't signed in).
const reviewUrl = (token) => `${API_BASE_URL}/approvals/review/${encodeURIComponent(token)}`;
const reviewConfig = { headers: PLATFORM_HEADERS, withCredentials: false };
export const approvalsApi = {
  send: (projectIds, { email, message } = {}) =>
    data(client.post('/approvals', { project_ids: projectIds, email: email || null, message: message || null })),
  review: {
    // -> {doctor, message, expires_at, items: [{project, workspace, decision, comment}]}; 404 unknown, 410 expired.
    get: (token) => data(axios.get(reviewUrl(token), reviewConfig)),
    // decisions: [{project_id, approved, comment?}] -> the same shape as get.
    decide: (token, decisions) => data(axios.post(reviewUrl(token), { decisions }, reviewConfig)),
  },
};
