export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CONTENT_TYPES = [
  { value: 'All', label: 'All' },
  { value: 'Carousel', label: 'Carousel' },
  { value: 'Reel content', label: 'Reel content' },
  { value: 'Video script', label: 'Video script' },
  { value: 'Images', label: 'Images' },
  { value: 'Single Post', label: 'Single post' },
];

// Types not offered for now: they stay in CONTENT_TYPES so older projects that made them
// still show their names. Take a type out of this list to offer it again.
export const HIDDEN_CONTENT_TYPES = ['Video script', 'Images', 'Single Post'];

// The types a doctor can pick when creating content or setting a default.
export const OFFERED_CONTENT_TYPES = CONTENT_TYPES.filter((t) => !HIDDEN_CONTENT_TYPES.includes(t.value));

// What "Generate" makes for each content type (the backend's ASSETS_BY_CONTENT_TYPE).
export const CONTENT_TYPE_OUTPUT = {
  All: 'Everything: carousel, reel, video script, single post and caption. The carousel pictures run across its slides.',
  Carousel: 'A carousel whose background picture runs across the slides, plus a caption.',
  'Reel content': 'A reel script of up to 60 seconds, plus a caption.',
  'Video script': 'A video script as long as you choose below, plus a caption with hashtags.',
  Images: 'A set of 4 images.',
  'Single Post': 'One post: a picture with its words on it, plus a caption.',
};

// "Carousel and Reel content": the content types a project makes, in words.
export function contentTypesLabel(types) {
  const labels = (types || []).map(contentTypeLabel);
  return labels.length <= 1 ? labels[0] || '' : `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

// A project's content types in words (older projects have only content_type).
export const projectTypesLabel = (p) => contentTypesLabel(p?.content_types?.length ? p.content_types : [p?.content_type]);

// What a choice of several content types makes (one caption covers them all).
export function contentTypesOutput(types) {
  if (!types?.length) return 'Choose at least one type of content.';
  if (types.length === 1) return CONTENT_TYPE_OUTPUT[types[0]];
  const parts = { Carousel: 'a carousel', 'Reel content': 'a reel script of up to 60 seconds', 'Video script': 'a video script of the length you choose', Images: 'a set of 4 images', 'Single Post': 'a single post' };
  const made = types.map((t) => parts[t]);
  const withCaption = types.some((t) => t !== 'Images') ? ', plus one caption for them all' : '';
  return `${made.slice(0, -1).join(', ')} and ${made[made.length - 1]}${withCaption}.`.replace(/^./, (c) => c.toUpperCase());
}

// The video script's length: the create page's slider, in seconds. Mirrors the backend's
// MIN/MAX/DEFAULT_VIDEO_SECONDS (app/services/providers/common.py).
export const VIDEO_SECONDS = { min: 30, max: 300, step: 15, default: 90 };

// A carousel's slides: the create page's slider. The closing contact slide is added on top
// and isn't counted. Mirrors the backend's MIN/MAX/DEFAULT_CAROUSEL_SLIDES.
export const CAROUSEL_SLIDES = { min: 2, max: 10, default: 4 };

// Whether these content types make a carousel (Carousel, or All).
export const makesCarousel = (types) => types.includes('Carousel') || types.includes('All');

// Whether these content types make a video script (Video script, or All).
export const makesVideoScript = (types) => types.includes('Video script') || types.includes('All');

// 90 -> "1 min 30 s", 120 -> "2 min", 45 -> "45 s".
export function durationLabel(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (!minutes) return `${rest} s`;
  return `${minutes} min${rest ? ` ${rest} s` : ''}`;
}

// The languages content is made in: English by default, Hindi and Marathi on Pro (written
// natively in that language). Mirrors the backend's Language enum.
export const LANGUAGES = [
  { value: 'English', label: 'English' },
  { value: 'Hindi', label: 'हिन्दी' },
  { value: 'Marathi', label: 'मराठी' },
];

export const AUDIENCES = ['Patients (general)', 'Hypertensive patients', 'Elderly patients', 'Caregivers', 'Young adults'];
export const TONES = ['Educational', 'Awareness', 'Clinical and precise', 'Conversational', 'Myth-busting'];
export const SPECIALIZATIONS = [
  'Cardiology', 'General medicine', 'Paediatrics', 'Dermatology', 'Obstetrics & Gynaecology (OB-GYN)',
  'Orthopaedics', 'Endocrinology', 'Diabetology', 'Psychiatry', 'ENT', 'Ophthalmology', 'Physiotherapy',
  'Dentistry', 'Ayurveda',
];
// What the doctor is called on slides ("Cardiologist", not "Cardiology").
const SPECIALIST_TITLES = {
  'cardiology': 'Cardiologist',
  'general medicine': 'General Physician',
  'general practice': 'General Practitioner',
  'paediatrics': 'Paediatrician',
  'pediatrics': 'Pediatrician',
  'dermatology': 'Dermatologist',
  'obstetrics & gynaecology (ob-gyn)': 'Obstetrician & Gynaecologist',
  'obstetrics & gynaecology': 'Obstetrician & Gynaecologist',
  'ob-gyn': 'Obstetrician & Gynaecologist',
  'gynaecology': 'Gynaecologist',
  'orthopaedics': 'Orthopaedic Surgeon',
  'orthopedics': 'Orthopedic Surgeon',
  'endocrinology': 'Endocrinologist',
  'diabetology': 'Diabetologist',
  'psychiatry': 'Psychiatrist',
  'ent': 'ENT Specialist',
  'ophthalmology': 'Ophthalmologist',
  'physiotherapy': 'Physiotherapist',
  'dentistry': 'Dentist',
  'ayurveda': 'Ayurvedic Physician',
  'homeopathy': 'Homeopathic Physician',
  'nutrition': 'Nutritionist',
  'general surgery': 'General Surgeon',
};

export function specialistTitle(specialization) {
  const value = (specialization || '').trim();
  if (!value) return '';
  const known = SPECIALIST_TITLES[value.toLowerCase()];
  if (known) return known;
  // Anything else typed in: "Neurology" -> "Neurologist".
  if (/ology$/i.test(value)) return value.replace(/ology$/i, 'ologist');
  return value;
}

// Where a project still being made was left: the create page's step, or its content not yet
// generated. Null once the content is made (the status says the rest).
export function leftAt(project) {
  if (project.draft_step === 'ideas') return 'Ideas';
  if (project.draft_step) return 'Details';
  return project.status === 'Draft' ? 'Generate' : null;
}

// Where a project opens: a draft still on the create page goes back there.
export const projectPath = (project) => (project.draft_step ? `/create?draft=${project.id}` : `/projects/${project.id}`);

// "FREE plan", or "Beta" while plans are off for beta testing.
export const planLabel = (user) => (user?.beta ? 'Beta' : `${user?.plan_tier} plan`);

export const PROJECT_STATUSES = ['Draft', 'Generating', 'In Review', 'Awaiting Approval', 'Approved', 'Exported'];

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

// A plan the server just rearranged (a trending series) drops this browser's swaps, so its
// days show where the server put them.
export function clearSwaps(planId) {
  try { localStorage.removeItem(swapKey(planId)); } catch { /* storage unavailable */ }
}

// "Thu 8 Oct": a planned day's date, for messages.
export function shortDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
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
// A trending series' day is titled by its topic; its label is the angle, shown beside it.
export const dayTitle = (day) => (day.trend_id ? day.topic : day.label || day.topic);
export function daySubtitle(day) {
  if (day.source_name) return `Source: ${day.source_name}`;
  return day.topic !== dayTitle(day) ? day.topic : '';
}

const slug = (status) => status.toLowerCase().replace(/\s+/g, '-');
export const statusClass = (status) => `pill pill-${slug(status)}`;
