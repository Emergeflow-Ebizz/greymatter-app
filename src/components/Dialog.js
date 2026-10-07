import { useEffect } from 'react';

export default function Dialog({ onClose, wide = false, label, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="scrim" onMouseDown={onClose}>
      <div
        className={`dialog ${wide ? 'dialog-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

// "Accept the idea first" notice shown before creating content for a day that isn't accepted.
export function AcceptFirstDialog({ dayName, topic, busy, onAccept, onClose }) {
  return (
    <Dialog onClose={onClose} label="Accept the idea first">
      <span className="kicker kicker-brand">Idea not accepted</span>
      <h3 className="dialog-title">Accept the idea first</h3>
      <p className="body mt-8">Accept {dayName}'s idea, “{topic}”, before generating content for it.</p>
      <button className="btn btn-primary btn-block btn-md mt-16" disabled={busy} onClick={onAccept}>
        {busy ? 'Accepting…' : 'Accept idea and continue'}
      </button>
      <button className="btn btn-ghost btn-block" onClick={onClose}>Not now</button>
    </Dialog>
  );
}
