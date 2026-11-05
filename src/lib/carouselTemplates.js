// The designed carousel templates, drawn by components/templates/TemplateSlide. The backend's
// app/services/carousel_templates.py holds the same layouts (fields, counts, picture boxes)
// and the content model fills them; keep the two in step.
//
// Every slide is drawn on a 540x675 canvas (4:5) and scaled to fit; exports render it at 2x
// (1080x1350). `sample` is each template's placeholder content: it fills the template picker,
// and an empty field shows its sample as a faded hint while editing, so a slide never looks blank.

import mono from './templateMeta/mono';
import violet from './templateMeta/violet';
import serif from './templateMeta/serif';
import circled from './templateMeta/circled';
import bloom from './templateMeta/bloom';
import phone from './templateMeta/phone';
import sunrise from './templateMeta/sunrise';
import note from './templateMeta/note';

export const TEMPLATE_WIDTH = 540;
export const TEMPLATE_HEIGHT = 675;

export const TEMPLATES = {
  vitals: {
    name: 'Vital Signs',
    tone: 'dark',
    base: ['#0B1626'],
    fonts: { heading: 'Plus Jakarta Sans', body: 'Inter', mono: 'JetBrains Mono' },
    images: ['1:1', '3:4', null, null],
    sample: [
      {
        kicker: 'YOUR BODY, YOUR NUMBERS', title: 'Your vital signs, explained simply',
        body: 'What they mean, how to check them, and what is normal for most adults.', items_label: 'EXAMPLE READINGS',
        items: [{ label: 'HR', value: '72', unit: 'bpm' }, { label: 'BP', value: '118/76', unit: 'mmHg' }, { label: 'SpO2', value: '98', unit: '%' }],
      },
      {
        kicker: 'TRY IT NOW', title: 'How to check your own pulse', body: 'Your pulse is your heart rate. It takes about 30 seconds.',
        note: 'Adults at rest: usually 60 to 100 bpm',
        items: [
          { text: 'Palm up. Place two fingers on your wrist, just below the thumb.' }, { text: 'Press gently until you feel a beat.' },
          { text: 'Count the beats for 30 seconds.' }, { text: 'Double it. That is your beats per minute.' },
        ],
      },
      {
        kicker: 'YOUR NORMAL', title: 'Your ranges at a glance', body: 'Typical values for healthy adults at rest. Write your own in.',
        note: 'Typical adult values. Your doctor sets your own.',
        items: [
          { label: 'RESTING PULSE', value: '60-100', unit: 'bpm' }, { label: 'BLOOD PRESSURE', value: '<120/80', unit: 'mmHg' },
          { label: 'OXYGEN LEVEL', value: '95-100', unit: '% SpO2' }, { label: 'FASTING SUGAR', value: '70-99', unit: 'mg/dL' },
        ],
      },
      {
        kicker: 'SAVE THIS CARD', title: 'Your personal health card', items_label: 'MY HEALTH CARD',
        items: [{ label: 'MY BLOOD PRESSURE' }, { label: 'MY RESTING PULSE' }, { label: 'LAST CHECK-UP' }, { label: 'NEXT CHECK-UP' }],
        quote: 'Knowing your own normal helps you notice changes early.',
        note: 'Screenshot this card and fill it in after your next check-up.',
      },
    ],
  },
  warm: {
    name: 'Warm Explainer',
    tone: 'light',
    base: ['#FFF1EA'],
    fonts: { heading: 'Archivo', body: 'DM Sans' },
    images: ['1:1', null, null, null],
    sample: [
      { title: 'Anaemia: more than just feeling tired', body: 'Low iron is a common cause. Here is how to spot it, and what helps.', cta: 'Swipe to learn' },
      {
        title: 'What is anaemia?', body: 'Your blood has fewer healthy red blood cells, or less haemoglobin, so less oxygen reaches your body.',
        items_label: 'COMMON CAUSES', flow: ['Lungs', 'Red blood cells', 'Your body'],
        items: [
          { title: 'Low iron', text: 'The most common cause worldwide' }, { title: 'Blood loss', text: 'Such as heavy periods or slow bleeding' },
          { title: 'Low B12 or folate', text: 'From diet or absorption problems' },
        ],
      },
      {
        title: 'Signs to notice', body: 'Symptoms often build slowly and are easy to miss.',
        note: 'Pair iron-rich foods like lentils, leafy greens and meat with vitamin C to help absorption.',
        items: ['Tiredness, low energy', 'Pale skin', 'Short of breath', 'Fast heartbeat', 'Headaches, dizziness', 'Cold hands and feet'].map((text) => ({ text })),
      },
      {
        title: 'Key takeaway', quote: 'Feeling tired all the time is not something to ignore. A simple blood test can check for anaemia.',
        items: ['Low iron is the most common cause', 'Signs often build slowly', 'Take iron tablets only on medical advice'].map((text) => ({ text })),
        cta: 'Share this with someone who is always tired.', note: 'For general awareness only. Not a substitute for personal medical advice.',
      },
    ],
  },
  guide: {
    name: 'Health Guide',
    tone: 'light',
    base: ['#F6F5F1'],
    fonts: { heading: 'Spectral', body: 'Inter' },
    images: ['16:9', null, null, null],
    sample: [
      { kicker: 'Seasonal health', title: 'Flu season: how to protect yourself', body: 'What the flu feels like, how it differs from a cold, and simple steps that help.' },
      {
        title: 'Flu or common cold?', body: 'They can feel alike, but the flu usually comes on faster and hits harder.', columns: ['SYMPTOM', 'FLU', 'COLD'],
        items: [
          { title: 'Onset', value: 'Sudden', text: 'Gradual' }, { title: 'Fever', value: 'Common', text: 'Rare' },
          { title: 'Body aches', value: 'Common, often severe', text: 'Slight' }, { title: 'Tiredness', value: 'Can be extreme', text: 'Mild' },
          { title: 'Stuffy nose', value: 'Sometimes', text: 'Common' },
        ],
      },
      {
        title: 'Four ways to protect yourself',
        items: [
          { title: 'Get a flu vaccine every year', text: 'Recommended for most people aged 6 months and older' },
          { title: 'Wash your hands well', text: 'Soap and water for at least 20 seconds' },
          { title: 'Cover coughs and sneezes', text: 'Use a tissue or the inside of your elbow' },
          { title: 'Rest at home when unwell', text: 'It helps you recover and protects others' },
        ],
      },
      {
        title: 'Key takeaway', quote: 'A yearly flu vaccine is one of the best ways to lower your risk.', items_label: 'SEE A DOCTOR PROMPTLY IF YOU HAVE',
        items: ['Difficulty breathing or chest pain', 'Confusion, or dizziness that does not go away', 'Fever or cough that improves, then returns worse'].map((text) => ({ text })),
        note: 'Save this and share it with family before flu season starts.',
      },
    ],
  },
  pastel: {
    name: 'Pastel Panels',
    tone: 'light',
    base: ['#ECE6FF', '#DDF4E8', '#FFE7D8', '#DFEAFF'],
    fonts: { heading: 'Plus Jakarta Sans', body: 'Plus Jakarta Sans' },
    images: ['1:1', '1:1', null, null],
    sample: [
      { kicker: 'THYROID HEALTH', title: 'Your thyroid: small gland, big role', body: 'How it works, what goes wrong, and when to get it checked.' },
      {
        title: 'What does the thyroid do?', body: 'It makes hormones that help set the pace of many processes in your body.',
        note: 'Butterfly-shaped, it sits at the front of your neck, just below the voice box.',
        items: [
          { title: 'Energy use', text: 'How fast your body uses energy' }, { title: 'Heart rate', text: 'Helps set how fast your heart beats' },
          { title: 'Body temperature', text: 'Helps keep you warm' },
        ],
      },
      {
        title: 'Too little or too much?', body: 'Both can happen, and they feel quite different.',
        note: 'These signs overlap with many other conditions, so only a blood test can tell.',
        items: [
          { label: 'TOO LITTLE HORMONE', title: 'Underactive', points: ['Tiredness', 'Weight gain', 'Feeling cold', 'Dry skin and hair'] },
          { label: 'TOO MUCH HORMONE', title: 'Overactive', points: ['Weight loss', 'Fast heartbeat', 'Anxious or shaky', 'Feeling hot, sweating'] },
        ],
      },
      {
        title: 'Key takeaway', quote: 'A simple TSH blood test can show how well your thyroid is working.',
        items: ['Common and treatable', 'Signs can be subtle', 'One blood test checks it'].map((text) => ({ text })),
        cta: 'Always tired or always cold? Mention it at your next check-up.',
        note: 'For general awareness only. Not a substitute for personal medical advice.',
      },
    ],
  },
  snapshot: {
    name: 'Lab Snapshot',
    tone: 'dark',
    base: ['#1B2254'],
    fonts: { heading: 'Space Grotesk', body: 'Inter' },
    images: ['1:1', null, null, null],
    sample: [
      { kicker: 'BLOOD SUGAR BASICS', title: 'What your HbA1c number tells you', body: 'One blood test, a three-month picture of your blood sugar.', cta: 'SWIPE' },
      {
        title: 'A three-month snapshot', body: 'HbA1c measures sugar stuck to your red blood cells, which live for about three months.',
        flow: ['Month 1', 'Month 2', 'Month 3'],
        items: [
          { title: '2 to 3 months', text: 'An average, not a single moment' }, { title: 'Usually no fasting', text: 'Check what your lab advises' },
          { title: 'Diagnose and track', text: 'Used for both screening and follow-up' },
        ],
      },
      {
        title: 'HbA1c ranges in adults', body: 'Results are shown as a percentage.',
        note: 'Living with diabetes? Your own target is set with your doctor.',
        items: [
          { title: 'Below 5.7%', text: 'Normal', value: '5.7%' }, { title: '5.7% to 6.4%', text: 'Prediabetes', value: '6.5%' },
          { title: '6.5% or higher', text: 'Diabetes', value: '' },
        ],
      },
      {
        title: 'Key takeaway', quote: 'HbA1c shows the bigger picture of your blood sugar, not just one day.',
        items: ['Reflects the last 2 to 3 months', 'Below 5.7% is the normal range', 'Your doctor explains what your result means'].map((text) => ({ text })),
        cta: 'Ask your doctor whether an HbA1c test is right for you.', note: 'General information only. Not personal medical advice.',
      },
    ],
  },
  circles: {
    name: 'Calm Circles',
    tone: 'light',
    base: ['#F0F1F0'],
    fonts: { heading: 'Anton', body: 'Montserrat' },
    images: [null, null, null, null],
    sample: [
      { kicker: 'STRESS AND YOUR HEALTH', title: 'Transform chaos into calm' },
      { title: 'Mindful breathing', body: 'Take a deep breath and let it all go. Mindful breathing is a powerful tool to center yourself in the present moment.' },
      { title: 'Grounding in the present', body: 'Find peace in the here and now. Ground yourself by focusing on your breath and the world around you.' },
      { title: 'Mindful awareness', body: 'Notice your thoughts and feelings. Awareness helps you respond rather than react.' },
    ],
  },
  // Each in its own file (lib/templateMeta), drawn by its component in components/templates.
  mono,
  violet,
  serif,
  circled,
  bloom,
  phone,
  sunrise,
  note,
};

export const TEMPLATE_KEYS = Object.keys(TEMPLATES);

export const templateFonts = (key) => Object.values(TEMPLATES[key]?.fonts || {});

// A template's sample carousel, stored the way generated slides are.
export function sampleSlides(key) {
  return TEMPLATES[key].sample.map((fields) => ({ heading: fields.title, body: fields.body || '', template: { ...fields, image: null } }));
}

// Set one field of a slide's template fields; `path` is e.g. ['title'] or ['items', 2, 'value'].
export function setField(slide, path, value) {
  const fields = structuredCopy(slide.template || {});
  let target = fields;
  path.slice(0, -1).forEach((step, i) => {
    if (target[step] === undefined || target[step] === null) target[step] = typeof path[i + 1] === 'number' ? [] : {};
    target = target[step];
  });
  target[path[path.length - 1]] = value;
  return { ...slide, template: fields, heading: fields.title || '', body: fields.body || '' };
}

export function getField(fields, path) {
  return path.reduce((value, step) => (value == null ? undefined : value[step]), fields);
}

function structuredCopy(value) {
  return JSON.parse(JSON.stringify(value));
}

// Which slides of a template have a picture box (index -> aspect ratio).
export const pictureAspect = (key, index) => TEMPLATES[key]?.images[index] || null;
