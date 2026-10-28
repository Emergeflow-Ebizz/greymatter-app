import { Across, Avatar, Icon, Logo, Pic, T, cycleIcon, doctorName, doctorRole, pad, useTemplate } from './parts';

// Vital Signs: a dark monitor with a running ECG trace, monospace labels and neon readings.
const ACCENTS = ['#3BE8A0', '#F5B841', '#3BC7F0', '#F06B8F'];

// One ECG beat every 160px, all the way across the carousel.
function ecg(width, y) {
  let d = `M0 ${y}`;
  for (let x = 0; x < width; x += 160) {
    d += ` L${x + 40} ${y} l10 -8 l10 8 L${x + 84} ${y} l6 18 l10 -64 l9 62 l6 -16 L${x + 128} ${y} l8 -6 l8 6 L${x + 160} ${y}`;
  }
  return d;
}

function Chrome({ last }) {
  const { index, count, brand } = useTemplate();
  return (
    <>
      <div className="v-top">
        <span className="v-tag"><i /> VITALS {pad(index + 1)} / {pad(count)}</span>
        <Logo className="v-logo" />
      </div>
      <Across height={160} top={60}>{(w) => <path d={ecg(w, 70)} fill="none" stroke="#3BE8A0" strokeWidth="2.4" strokeLinejoin="round" className="v-ecg" />}</Across>
      <Across height={40} top={598}>
        {(w) => (
          <g stroke="#2A3E5A" strokeWidth="1">
            <line x1="0" x2={w} y1="6" y2="6" />
            {Array.from({ length: Math.ceil(w / 27) }, (_, k) => <line key={k} x1={k * 27} x2={k * 27} y1="6" y2={k % 5 ? 12 : 18} />)}
          </g>
        )}
      </Across>
      <div className="v-foot">
        {index === 0 && <span className="v-swipe">SWIPE &gt;&gt;</span>}
        {index > 0 && !last && <T path="note" className="v-footnote" />}
        {last && (
          <>
            <span className="v-reviewed"><Avatar /> Reviewed by {doctorName(brand)}, {doctorRole(brand)}</span>
            <span className="v-disclaimer">General information, not medical advice</span>
          </>
        )}
      </div>
    </>
  );
}

function Cover() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="kicker" className="v-kicker" />
      <T path="title" as="h1" className="v-title v-title-xl" />
      <div className="v-cover-row">
        <div className="v-cover-text">
          <T path="body" as="p" className="v-body" />
          <T path="items_label" className="v-mini" />
          {(fields.items || []).slice(0, 3).map((item, i) => (
            <div key={i} className="v-reading">
              <T path={['items', i, 'label']} className="v-reading-label" />
              <T path={['items', i, 'value']} className="v-reading-value" style={{ color: ACCENTS[i] }} />
              <T path={['items', i, 'unit']} className="v-unit" />
            </div>
          ))}
        </div>
        <Pic className="v-pic-square" />
      </div>
    </>
  );
}

function Steps() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="kicker" className="v-kicker" />
      <T path="title" as="h2" className="v-title" />
      <T path="body" as="p" className="v-body v-body-wide" />
      <div className="v-steps-row">
        <Pic className="v-pic-tall" />
        <ol className="v-steps">
          {(fields.items || []).slice(0, 4).map((_, i) => (
            <li key={i}><span className="v-step-n">{pad(i + 1)}</span><T path={['items', i, 'text']} className="v-step-text" /></li>
          ))}
        </ol>
      </div>
    </>
  );
}

function Ranges() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="kicker" className="v-kicker" />
      <T path="title" as="h2" className="v-title" />
      <T path="body" as="p" className="v-body v-body-wide" />
      <div className="v-ranges">
        {(fields.items || []).slice(0, 4).map((_, i) => (
          <div key={i} className="v-range">
            <div className="v-range-head" style={{ color: ACCENTS[i] }}>
              <T path={['items', i, 'label']} />
              <Icon name={cycleIcon(['heart', 'clock', 'wind', 'drop'], i)} size={12} />
            </div>
            <div className="v-range-value" style={{ color: ACCENTS[i] }}>
              <T path={['items', i, 'value']} /> <T path={['items', i, 'unit']} className="v-unit" />
            </div>
            <div className="v-yours"><span>YOURS</span><i /></div>
          </div>
        ))}
      </div>
    </>
  );
}

function Card() {
  const { fields } = useTemplate();
  return (
    <>
      <T path="kicker" className="v-kicker" />
      <T path="title" as="h2" className="v-title" />
      <div className="v-card">
        <div className="v-card-head"><T path="items_label" /><Icon name="pulse" size={20} /></div>
        <div className="v-card-grid">
          {(fields.items || []).slice(0, 4).map((_, i) => (
            <div key={i} className="v-card-field"><T path={['items', i, 'label']} /><i /></div>
          ))}
        </div>
      </div>
      <T path="quote" as="p" className="v-quote" />
      <T path="note" as="p" className="v-body" />
    </>
  );
}

const SLIDES = [Cover, Steps, Ranges, Card];

export default function Vitals() {
  const { index, count } = useTemplate();
  const Slide = SLIDES[index] || Card;
  return (
    <>
      <Chrome last={index === count - 1 && index > 0} />
      <div className="v-main"><Slide /></div>
    </>
  );
}
