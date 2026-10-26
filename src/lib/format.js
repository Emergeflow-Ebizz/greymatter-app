export const PLAN_TIERS = ['FREE', 'PRO', 'PREMIUM'];

// Every backend endpoint that calls the AI provider, keyed by the `feature` on
// each usage record. `operations` are the provider methods it calls, and
// `usedIn` is where a doctor triggers it in the MedScribe app.
export const AI_FEATURES = {
  weekly_plan_ideas: {
    label: 'Weekly plan ideas',
    endpoint: 'GET /weekly-plan',
    usedIn: 'Home, Weekly plan (first open of a new week)',
    operations: ['generate_ideas'],
    credits: 'No credits',
  },
  weekly_plan_regenerate: {
    label: 'Regenerate day idea',
    endpoint: 'POST /weekly-plan/days/{id}/regenerate',
    usedIn: 'Weekly plan › Regenerate',
    operations: ['generate_ideas'],
    credits: '2 credits',
  },
  project_strategy: {
    label: 'Content strategy',
    endpoint: 'POST /projects',
    usedIn: 'Create content › Generate',
    operations: ['generate_strategy'],
    credits: 'No credits',
  },
  asset_generation: {
    label: 'Asset generation',
    endpoint: 'POST /projects/{id}/strategy/approve',
    usedIn: 'Project details › Approve strategy',
    operations: ['generate_carousel_slides', 'generate_video_script', 'generate_caption', 'generate_images'],
    credits: '12 credits, 4 images',
  },
  asset_regenerate: {
    label: 'Asset regenerate',
    endpoint: 'POST /projects/{id}/assets/{key}/regenerate',
    usedIn: 'Project details › Regenerate asset',
    operations: ['generate_carousel_slides', 'generate_video_script', 'generate_caption', 'generate_images'],
    credits: '4 credits, 1 image for images',
  },
};

const EMPTY_USAGE = { calls: 0, input_tokens: 0, output_tokens: 0, images: 0, cost_usd: 0, errors: 0 };

export const featureInfo = (key) =>
  AI_FEATURES[key] || { label: key, endpoint: '', usedIn: 'Not in the feature list yet', operations: [], credits: '' };

// All known features, zero-filled, plus any the backend reports that this list doesn't know yet.
export function featureRows(byFeature = []) {
  const reported = Object.fromEntries(byFeature.map((r) => [r.feature, r]));
  const keys = [...new Set([...Object.keys(AI_FEATURES), ...Object.keys(reported)])];
  return keys
    .map((feature) => ({ ...EMPTY_USAGE, feature, ...reported[feature] }))
    .sort((a, b) => totalTokens(b) - totalTokens(a));
}

export const totalTokens = (u) => (u?.input_tokens || 0) + (u?.output_tokens || 0);

export const formatNumber = (n) => Number(n || 0).toLocaleString('en-IN');

export function compactNumber(n) {
  const v = Number(n || 0);
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e4) return `${(v / 1e3).toFixed(1)}K`;
  return formatNumber(v);
}

export const formatUsd = (n) => `$${Number(n || 0).toFixed(2)}`;
export const percent = (part, whole) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : '0%');

export const formatDate = (iso) =>
  (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never');

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function relativeTime(iso) {
  if (!iso) return 'Never';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  const days = Math.floor(diff / 86400);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

export function initials(name = '') {
  const parts = name.replace(/^Dr\.?\s+/i, '').trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || '') || 'MS';
}

export const tierLabel = (tier = '') => tier.charAt(0) + tier.slice(1).toLowerCase();
