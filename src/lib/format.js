export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CONTENT_TYPES = [
  { value: 'Carousel', label: 'Carousel' },
  { value: 'Reel content', label: 'Reel content' },
  { value: 'Video script', label: 'Video script' },
  { value: 'Images', label: 'Images' },
  { value: 'Single Post', label: 'Single post' },
];

export const LANGUAGES = [
  { value: 'English', label: 'English' },
  { value: 'Hindi', label: 'हिन्दी' },
  { value: 'Marathi', label: 'मराठी' },
];

export const AUDIENCES = ['Patients (general)', 'Hypertensive patients', 'Elderly patients', 'Caregivers', 'Young adults'];
export const TONES = ['Educational', 'Awareness', 'Clinical and precise', 'Conversational', 'Myth-busting'];
export const SPECIALIZATIONS = [
  'Cardiology', 'General medicine', 'Paediatrics', 'Dermatology', 'Gynaecology',
  'Orthopaedics', 'Endocrinology', 'Psychiatry', 'ENT', 'Ophthalmology',
];
export const PROJECT_STATUSES = ['Draft', 'Generating', 'In Review', 'Approved', 'Exported'];

export const contentTypeLabel = (value) =>
  CONTENT_TYPES.find((t) => t.value === value)?.label || value;

export function initials(name = '') {
  const parts = name.replace(/^Dr\.?\s+/i, '').trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || '') || 'MS';
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// Monday-based index of today, matching the backend's day_index.
export const todayIndex = () => (new Date().getDay() + 6) % 7;

export function relativeTime(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  const days = Math.floor(diff / 86400);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

export function weekRange(weekStart) {
  const start = new Date(`${weekStart}T00:00:00`);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const month = (d) => d.toLocaleString('en-GB', { month: 'long' });
  const short = start.toLocaleString('en-GB', { month: 'short' }).toUpperCase();
  const range =
    month(start) === month(end)
      ? `${start.getDate()}–${end.getDate()} ${month(end)}`
      : `${start.getDate()} ${month(start)} – ${end.getDate()} ${month(end)}`;
  return { kicker: `Week of ${start.getDate()} ${short}`, range };
}

// Accepted days come from the backend. The design also shows the next two
// not-yet-accepted days as "Planned" and the rest of the week as "Suggested".
export function dayStatus(day) {
  if (day.status === 'Accepted') return 'Accepted';
  const offset = day.day_index - todayIndex();
  return offset >= 0 && offset <= 2 ? 'Planned' : 'Suggested';
}

// The backend has no endpoint for moving a day yet, so swaps are kept per
// week in this browser and applied on top of the plan the API returns.
const swapKey = (planId) => `ms_week_swaps_${planId}`;

export function applySwaps(plan) {
  let order = {};
  try { order = JSON.parse(localStorage.getItem(swapKey(plan.id))) || {}; } catch { order = {}; }
  return plan.days
    .map((d) => ({ ...d, day_index: order[d.id] ?? d.day_index }))
    .sort((a, b) => a.day_index - b.day_index);
}

export function saveSwap(planId, days, fromIndex, toIndex) {
  const order = Object.fromEntries(days.map((d) => [d.id, d.day_index]));
  const a = days.find((d) => d.day_index === fromIndex);
  const b = days.find((d) => d.day_index === toIndex);
  if (a) order[a.id] = toIndex;
  if (b) order[b.id] = fromIndex;
  try { localStorage.setItem(swapKey(planId), JSON.stringify(order)); } catch { /* storage unavailable */ }
}

// Same display as the mobile app: the day's label is the headline, with its
// news source (when the backend provides one) or the topic underneath.
export const dayTitle = (day) => day.label || day.topic;
export function daySubtitle(day) {
  if (day.source_name) return `Source: ${day.source_name}`;
  return day.topic !== dayTitle(day) ? day.topic : '';
}

const slug = (status) => status.toLowerCase().replace(/\s+/g, '-');
export const statusClass = (status) => `pill pill-${slug(status)}`;
export const statusInk = (status) => `ink-${slug(status)}`;
