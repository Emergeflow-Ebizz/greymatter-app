import { useState } from 'react';
import Dialog from './Dialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { approvalsApi } from '../api';
import { errorMessage } from '../api/client';
import { CloseIcon } from './Icons';

const MAX_MESSAGE = 500; // the API's limit

// "Send to doctor for approval": one email with a review link for every project given. The
// address defaults to the account's own email; a note can go with it.
export default function ApprovalDialog({ projects, resend = false, onSent, onClose }) {
  const { user } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const many = projects.length > 1;

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await approvalsApi.send(projects.map((p) => p.id), { email: email.trim(), message: message.trim() });
      toast(`Sent to ${result.sent_to} for approval.`);
      onSent(result);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Dialog onClose={onClose} label="Send for approval">
      <form onSubmit={send}>
        <div className="card-head">
          <div>
            <span className="kicker kicker-brand">Doctor approval</span>
            <h3 className="dialog-title mt-4">
              {resend ? 'Send the approval link again' : many ? `Send ${projects.length} projects for approval` : 'Send to doctor for approval'}
            </h3>
          </div>
          <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close"><CloseIcon width={15} height={15} /></button>
        </div>
        <p className="body mt-8">
          The doctor gets one email with a link to review {many ? 'each project' : `“${projects[0]?.name}”`} and approve it or ask for
          changes. No sign-in needed. The link works for 14 days.
        </p>
        {many && (
          <ul className="approval-list">
            {projects.map((p) => <li key={p.id}>{p.name}</li>)}
          </ul>
        )}
        <label className="label mt-14" htmlFor="approval-email">Send to <span className="opt">· optional</span></label>
        <input id="approval-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder={user?.email || 'doctor@clinic.in'} />
        <p className="note">Leave it empty to send it to {user?.email ? <b>{user.email}</b> : 'your account email'}.</p>
        <label className="label mt-12" htmlFor="approval-message">Message <span className="opt">· optional</span></label>
        <textarea id="approval-message" className="textarea" maxLength={MAX_MESSAGE} value={message}
          onChange={(e) => setMessage(e.target.value)} placeholder="e.g. Please check the dosage advice on slide 3." />
        {error && <div className="banner banner-error mt-12">{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-md mt-16" disabled={busy}>
          {busy ? 'Sending…' : resend ? 'Resend for approval' : 'Send for approval'}
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={onClose}>Cancel</button>
      </form>
    </Dialog>
  );
}
