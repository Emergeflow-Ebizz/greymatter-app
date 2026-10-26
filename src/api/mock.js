// Dev-only stand-in for the backend, used when VITE_ADMIN_MOCK=true.
// Returns the same shapes as the real endpoints (see the contract in ./index.js),
// and models the AI calls each backend endpoint actually makes.

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pick = (list) => list[Math.floor(rand() * list.length)];
const between = (min, max) => Math.round(min + rand() * (max - min));
const iso = (ms) => new Date(ms).toISOString();

const DAY = 86400000;
const NOW = Date.now();
const FIRST = ['Ananya', 'Rahul', 'Priya', 'Vikram', 'Sneha', 'Arjun', 'Kavya', 'Rohan', 'Meera', 'Aditya', 'Isha', 'Karan', 'Neha', 'Siddharth', 'Pooja', 'Nikhil'];
const LAST = ['Mehta', 'Verma', 'Iyer', 'Shah', 'Kulkarni', 'Nair', 'Reddy', 'Joshi', 'Patil', 'Desai', 'Rao', 'Kapoor'];
const CITIES = ['Mumbai', 'Pune', 'Bengaluru', 'Delhi', 'Chennai', 'Hyderabad', 'Ahmedabad', 'Nagpur'];
const SPECIALIZATIONS = ['Cardiology', 'General medicine', 'Paediatrics', 'Dermatology', 'Gynaecology', 'Orthopaedics', 'Endocrinology', 'ENT'];
const TIERS = ['FREE', 'FREE', 'PRO', 'PRO', 'PRO', 'PREMIUM'];
// Placeholder monthly limits [credits, images].
const LIMITS = { FREE: [20, 4], PRO: [150, 40], PREMIUM: [500, 150] };

// Placeholder rates for mock cost figures only: USD per million tokens [input, output], USD per image.
const TEXT_RATES = [3, 15];
const IMAGE_RATE = 0.04;

// Token ranges per provider method: [input min, input max, output min, output max].
const OPS = {
  generate_ideas: [700, 1200, 250, 900],
  generate_strategy: [900, 1600, 300, 700],
  generate_carousel_slides: [1100, 1800, 700, 1500],
  generate_video_script: [1000, 1700, 800, 1600],
  generate_caption: [600, 1000, 200, 450],
  generate_images: [60, 140, 0, 0],
};

// [operation, images] for each AI call a request makes, as in the backend endpoints.
const ASSET_CALLS = [
  ['generate_carousel_slides', 0], ['generate_video_script', 0], ['generate_video_script', 0],
  ['generate_caption', 0], ['generate_images', 4], ['generate_images', 1],
];
const REQUESTS = {
  weekly_plan_ideas: () => [['generate_ideas', 0]],
  weekly_plan_regenerate: () => [['generate_ideas', 0]],
  project_strategy: () => [['generate_strategy', 0]],
  asset_generation: () => ASSET_CALLS,
  asset_regenerate: () => [pick(ASSET_CALLS)],
};
const FEATURE_POOL = [
  'weekly_plan_ideas', 'weekly_plan_regenerate', 'weekly_plan_regenerate', 'project_strategy', 'project_strategy',
  'project_strategy', 'asset_generation', 'asset_generation', 'asset_regenerate', 'asset_regenerate',
];

const users = Array.from({ length: 42 }, (_, i) => {
  const first = pick(FIRST);
  const last = pick(LAST);
  const city = pick(CITIES);
  const tier = pick(TIERS);
  const [creditsLimit, imagesLimit] = LIMITS[tier];
  return {
    id: i + 1,
    name: `Dr. ${first} ${last}`,
    email: `${first}.${last}${i + 1}@clinic.in`.toLowerCase(),
    phone: `+91 98${between(100, 999)} ${between(10000, 99999)}`,
    specialization: pick(SPECIALIZATIONS),
    credential: pick(['MBBS', 'MBBS, MD', 'MBBS, MS', 'MBBS, DNB']),
    registration_number: `MMC-${between(2005, 2022)}-${between(1000, 9999)}`,
    clinic_name: `${city} ${pick(['Heart', 'Care', 'Health', 'Family', 'Wellness'])} Clinic`,
    clinic_address: `${between(1, 90)}, ${pick(['MG Road', 'Station Road', 'Link Road', 'Main Street'])}, ${city}`,
    plan_tier: tier,
    is_active: rand() > 0.08,
    photo_url: null,
    two_factor_enabled: rand() < 0.3,
    credits_used: between(0, creditsLimit),
    credits_limit: creditsLimit,
    images_used: between(0, imagesLimit),
    images_limit: imagesLimit,
    project_count: between(0, 40),
    created_at: iso(NOW - between(3, 240) * DAY),
    last_active_at: null,
  };
});

let callId = 0;
const calls = [];
users.forEach((u) => {
  const start = Math.max(Date.parse(u.created_at), NOW - 90 * DAY);
  for (let r = between(0, 30); r > 0; r -= 1) {
    const feature = pick(FEATURE_POOL);
    const at = between(start, NOW);
    REQUESTS[feature]().forEach(([operation, images], step) => {
      const [inMin, inMax, outMin, outMax] = OPS[operation];
      const failed = rand() < 0.03;
      const input_tokens = between(inMin, inMax);
      const output_tokens = failed ? 0 : between(outMin, outMax);
      const madeImages = failed ? 0 : images;
      callId += 1;
      calls.push({
        id: callId,
        created_at: iso(at + step * 2500),
        user_id: u.id,
        user_name: u.name,
        feature,
        operation,
        model: images ? 'image-model' : 'content-model',
        input_tokens,
        output_tokens,
        images: madeImages,
        cost_usd: (input_tokens * TEXT_RATES[0] + output_tokens * TEXT_RATES[1]) / 1e6 + madeImages * IMAGE_RATE,
        latency_ms: failed ? between(300, 2000) : between(900, images ? 18000 : 9000),
        status: failed ? 'error' : 'success',
      });
    });
  }
});
calls.sort((a, b) => b.created_at.localeCompare(a.created_at));
users.forEach((u) => {
  u.last_active_at = calls.find((c) => c.user_id === u.id)?.created_at || u.created_at;
});

const since = (days) => iso(NOW - days * DAY);
const callsFor = ({ days = 30, user_id } = {}) =>
  calls.filter((c) => c.created_at >= since(days) && (!user_id || c.user_id === Number(user_id)));

const sum = (list) => list.reduce((t, c) => ({
  calls: t.calls + 1,
  input_tokens: t.input_tokens + c.input_tokens,
  output_tokens: t.output_tokens + c.output_tokens,
  images: t.images + c.images,
  cost_usd: t.cost_usd + c.cost_usd,
  errors: t.errors + (c.status === 'error' ? 1 : 0),
}), { calls: 0, input_tokens: 0, output_tokens: 0, images: 0, cost_usd: 0, errors: 0 });

function groupBy(list, key) {
  const groups = {};
  list.forEach((c) => { (groups[c[key]] = groups[c[key]] || []).push(c); });
  return Object.values(groups)
    .map((items) => ({ [key]: items[0][key], ...sum(items) }))
    .sort((a, b) => b.input_tokens + b.output_tokens - (a.input_tokens + a.output_tokens));
}

function withUsage(u) {
  const t = sum(callsFor({ days: 30, user_id: u.id }));
  return { ...u, tokens_30d: t.input_tokens + t.output_tokens };
}

const respond = (value) => new Promise((resolve) => {
  setTimeout(() => resolve(JSON.parse(JSON.stringify(value))), 250);
});
const notFound = () => Promise.reject({ response: { status: 404, data: { detail: 'User not found' } } });

let adminEmail = 'admin@medscribe.in';

const mock = {
  login: (email) => {
    adminEmail = email;
    return respond({ access_token: 'mock-access', refresh_token: 'mock-refresh', token_type: 'bearer' });
  },

  me: () => respond({ id: 0, name: 'MedScribe Admin', email: adminEmail, role: 'admin', photo_url: null }),

  users: ({ search, is_active, plan_tier, page = 1, page_size = 20 } = {}) => {
    const q = (search || '').toLowerCase();
    const matches = users
      .filter((u) => !q || [u.name, u.email, u.phone, u.clinic_name].some((v) => v.toLowerCase().includes(q)))
      .filter((u) => is_active === undefined || u.is_active === is_active)
      .filter((u) => !plan_tier || u.plan_tier === plan_tier)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const items = matches.slice((page - 1) * page_size, page * page_size).map(withUsage);
    return respond({ items, total: matches.length });
  },

  user: (id) => {
    const u = users.find((x) => x.id === Number(id));
    return u ? respond(withUsage(u)) : notFound();
  },

  updateUser: (id, fields) => {
    const u = users.find((x) => x.id === Number(id));
    if (!u) return notFound();
    Object.assign(u, fields);
    if (fields.plan_tier) [u.credits_limit, u.images_limit] = LIMITS[fields.plan_tier];
    return respond(withUsage(u));
  },

  aiUsage: ({ days = 30, user_id } = {}) => {
    const list = callsFor({ days, user_id });
    const topUsers = groupBy(list, 'user_id').slice(0, 10).map((row) => {
      const u = users.find((x) => x.id === row.user_id);
      return { ...row, name: u.name, email: u.email };
    });
    return respond({
      days: Number(days),
      totals: sum(list),
      by_feature: groupBy(list, 'feature'),
      by_model: groupBy(list, 'model'),
      top_users: topUsers,
      recent: list.slice(0, 25),
    });
  },
};

export default mock;
