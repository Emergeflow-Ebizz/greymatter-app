import '../styles/feedback.css';

// A phone showing a heartbeat trace, posts appearing, and a stethoscope listening in:
// a doctor making content. Inline by default; `overlay` covers the page for long actions.
export function LoaderArt({ size = 112 }) {
  return (
    <svg className="loader-art" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <circle className="loader-halo" cx="60" cy="62" r="46" />

      {/* Phone */}
      <rect x="37" y="16" width="46" height="86" rx="10" className="loader-phone" />
      <rect x="42" y="25" width="36" height="66" rx="4" className="loader-screen" />
      <rect x="54" y="20" width="12" height="2.6" rx="1.3" className="loader-speaker" />

      {/* Content being written on screen */}
      <rect x="46" y="31" width="28" height="15" rx="3" className="loader-card" />
      <rect x="46" y="70" width="20" height="3" rx="1.5" className="loader-line l1" />
      <rect x="46" y="76" width="26" height="3" rx="1.5" className="loader-line l2" />
      <rect x="46" y="82" width="16" height="3" rx="1.5" className="loader-line l3" />

      {/* Heartbeat trace */}
      <polyline className="loader-ecg" points="44,58 52,58 55,52 58,64 62,46 66,66 69,58 76,58" />

      {/* Stethoscope: ear tubes, tubing draped over the phone, swinging chest piece */}
      <g className="loader-steth">
        <path className="loader-tube" d="M24 22 C 22 34, 30 40, 36 42 M40 18 C 42 30, 38 38, 36 42" />
        <circle cx="24" cy="21" r="2.4" className="loader-ear" />
        <circle cx="40" cy="17" r="2.4" className="loader-ear" />
        <path className="loader-tube" d="M36 42 C 30 60, 28 86, 50 104 C 66 116, 90 112, 96 92" />
        <g className="loader-chest">
          <path className="loader-tube" d="M96 92 L 96 82" />
          <circle cx="96" cy="76" r="8" className="loader-bell" />
          <circle cx="96" cy="76" r="3.6" className="loader-bell-inner" />
          <circle cx="96" cy="76" r="8" className="loader-pulse" />
        </g>
      </g>
    </svg>
  );
}

export default function Loader({ label = 'Loading…', sub, overlay = false, size }) {
  const body = (
    <div className={`loader ${overlay ? 'loader-in-overlay' : ''}`} role="status" aria-live="polite">
      <LoaderArt size={size || (overlay ? 132 : 104)} />
      <div className="loader-label">{label}</div>
      {sub && <p className="loader-sub">{sub}</p>}
    </div>
  );
  return overlay ? <div className="loader-overlay">{body}</div> : body;
}
