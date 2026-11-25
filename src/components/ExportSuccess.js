import { useEffect, useRef, useState } from 'react';
import '../styles/feedback.css';

const REDIRECT_MS = 5000;

// Shown once an export goes through: a doctor with a tick, then on to the projects list
// after 5 seconds, or straight away on any click, tap or key. An optional action (such as
// "Download reel script") is a button that doesn't leave: using it stops the countdown,
// and the next click anywhere else goes on to the projects.
export default function ExportSuccess({ destinations, onDone, action = null }) {
  const done = useRef(onDone);
  done.current = onDone;
  const timer = useRef(null);
  const [held, setHeld] = useState(false);

  const runAction = () => {
    window.clearTimeout(timer.current);
    setHeld(true);
    action.onClick();
  };

  useEffect(() => {
    const finish = () => done.current();
    timer.current = window.setTimeout(finish, REDIRECT_MS);
    // Added after this click/keypress has finished, so the export click itself doesn't count.
    const arm = window.setTimeout(() => {
      window.addEventListener('pointerdown', finish);
      window.addEventListener('keydown', finish);
    }, 0);
    return () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(arm);
      window.removeEventListener('pointerdown', finish);
      window.removeEventListener('keydown', finish);
    };
  }, []);

  return (
    <div className="export-success" role="alertdialog" aria-modal="true" aria-labelledby="export-success-title"
      aria-describedby="export-success-sub">
      <div className="export-card">
        <div className="export-art" aria-hidden="true">
          <span className="export-burst">
            {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--i': i }} />)}
          </span>
          <svg viewBox="0 0 160 160" width="168" height="168" focusable="false">
            <circle cx="80" cy="84" r="64" className="doc-bg" />
            {/* Doctor: coat, shirt, head, hair */}
            <path className="doc-coat" d="M30 148 C 32 116, 52 104, 80 104 C 108 104, 128 116, 130 148 Z" />
            <path className="doc-shirt" d="M68 104 L 80 124 L 92 104 Z" />
            <path className="doc-lapel" d="M68 104 L 80 124 L 72 134 L 60 108 Z M92 104 L 80 124 L 88 134 L 100 108 Z" />
            <rect x="72" y="88" width="16" height="18" rx="6" className="doc-skin" />
            <circle cx="80" cy="70" r="22" className="doc-skin" />
            <path className="doc-hair" d="M58 68 C 56 48, 70 42, 82 44 C 96 45, 104 54, 102 68 C 98 58, 90 54, 80 55 C 70 55, 62 60, 58 68 Z" />
            <circle cx="72" cy="72" r="2.2" className="doc-eye" />
            <circle cx="88" cy="72" r="2.2" className="doc-eye" />
            <path className="doc-smile" d="M73 80 Q 80 86 87 80" />
            {/* Stethoscope round the neck */}
            <path className="doc-steth" d="M64 106 C 60 122, 66 134, 76 136 M96 106 C 100 120, 98 128, 92 132" />
            <circle cx="92" cy="135" r="5" className="doc-steth-bell" />
            <rect x="96" y="114" width="12" height="3" rx="1.5" className="doc-pen" />
          </svg>
          <svg className="export-tick" viewBox="0 0 52 52" width="58" height="58" focusable="false">
            <circle cx="26" cy="26" r="24" className="tick-circle" />
            <path className="tick-mark" d="M15 27 L 23 35 L 38 18" />
          </svg>
        </div>

        <h2 id="export-success-title" className="export-title">Exported successfully</h2>
        <p id="export-success-sub" className="export-sub">
          {destinations ? `Your content is on its way to ${destinations}.` : 'Your content was exported.'}
        </p>
        {action && (
          <button type="button" className="btn btn-secondary btn-md mt-12" onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()} onClick={runAction}>
            {action.label}
          </button>
        )}
        {!held && <div className="export-progress" aria-hidden="true"><span style={{ animationDuration: `${REDIRECT_MS}ms` }} /></div>}
        <p className="export-hint">
          {held ? 'Click anywhere to go to your projects.' : 'Taking you to your projects. Click anywhere to go now.'}
        </p>
      </div>
    </div>
  );
}
