// Phone Frame: see lib/carouselTemplates.js for what each entry holds.
const meta = {
  name: 'Phone Frame',
  tone: 'light',
  base: ['#E3D4D4'],
  fonts: { heading: 'Bebas Neue', body: 'Montserrat' },
  images: [null, null, null, null, null, null],
  sample: [
    { kicker: '#SUGARCHECK', title: 'When your report says prediabetes' },
    {
      kicker: '#SUGARCHECK', title: 'It can mean',
      items: [
        { text: 'Your sugar runs higher than ideal.' }, { text: 'Your body uses insulin less well.' },
        { text: 'It is not diabetes yet.' }, { text: 'Small changes can still turn it around.' },
        { text: 'It is time for regular check-ups.' },
      ],
    },
    {
      kicker: '#SUGARCHECK', title: 'Remember that',
      body: '...Prediabetes is a warning, not a verdict. Many people bring their sugar back to normal with food, movement and sleep.',
    },
    {
      kicker: '#SUGARCHECK', title: 'You can reframe', quote: '"I can never eat sweets again"', note: 'To',
      body: '"I can enjoy a small treat after a balanced meal"',
    },
    {
      kicker: '#SUGARCHECK', title: 'You can reframe', quote: '"I have no time to exercise"', note: 'To',
      body: '"A 15 minute walk after meals already counts"',
    },
    { kicker: '#SUGARCHECK', title: 'When did you last check yours?', body: 'Ask about an HbA1c test at your next visit.' },
  ],
};

export default meta;
