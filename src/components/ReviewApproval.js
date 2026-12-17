import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { approvalsApi } from '../api';
import { errorMessage } from '../api/client';
import { projectTypesLabel } from '../lib/format';
import { AssetBody } from './ProjectDetail';
import Loader from './Loader';
import '../styles/app.css';
import '../styles/studio.css';

const ASSET_LABELS = {
  carousel: 'Carousel', reel: 'Reel script', script: 'Video script', images: 'Images', post: 'Single post', caption: 'Caption',
};
const MAX_COMMENT = 1000; // the API's limit
const DECIDED = { approved: 'Approved', changes_requested: 'Changes requested' };
const longDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// What went wrong with the link, in words.
function linkProblem(e) {
  const status = e?.response?.status;
  if (status === 404) return ['This review link isn\'t valid', 'Check that the whole link from the email was opened, or ask for a new one.'];
  if (status === 410) return ['This review link has expired', 'Review links work for 14 days. Ask for the content to be sent again.'];
  return ['The content couldn\'t be loaded', errorMessage(e)];
}

// One project: its content exactly as the project page shows it, then Approve or Request changes.
function ReviewItem({ item, doctor, choice, onChoice }) {
  const { project, workspace } = item;
  const assets = [...(project.assets || [])].sort((a, b) => (b.key === 'carousel') - (a.key === 'carousel'));
  const decided = item.decision !== 'pending';
  return (
    <section className="card review-item">
      <div className="card-head">
        <div>
          <span className="kicker kicker-brand">{projectTypesLabel(project)} · {project.language}</span>
          <h2 className="card-title-lg" style={{ marginTop: 6 }}>{project.name}</h2>
        </div>
        {decided && <span className={`pill ${item.decision === 'approved' ? 'pill-approved' : 'pill-awaiting-approval'}`}>{DECIDED[item.decision]}</span>}
      </div>
      {project.topic && project.topic !== project.name && <p className="body mt-6">{project.topic}</p>}

      {assets.map((a) => (
        <div key={a.key} className="asset-section">
          <span className="kicker">{ASSET_LABELS[a.key] || a.key}</span>
          <div className="mt-8"><AssetBody asset={a} studio={a.key === 'carousel' || a.key === 'post' ? workspace : null} user={doctor} /></div>
        </div>
      ))}

      {decided ? (
        item.comment && <div className="callout-changes mt-14"><span className="kicker">Your comment</span><p className="body mt-6">{item.comment}</p></div>
      ) : (
        <div className="review-decide">
          <div className="grid-2" role="radiogroup" aria-label={`Decision for ${project.name}`}>
            <button type="button" role="radio" aria-checked={choice?.approved === true}
              className={`toggle-tile ${choice?.approved === true ? 'on' : ''}`} onClick={() => onChoice({ approved: true, comment: '' })}>
              Approve
            </button>
            <button type="button" role="radio" aria-checked={choice?.approved === false}
              className={`toggle-tile ${choice?.approved === false ? 'on changes' : ''}`} onClick={() => onChoice({ approved: false, comment: choice?.comment || '' })}>
              Request changes
            </button>
          </div>
          {choice?.approved === false && (
            <>
              <label className="label mt-12" htmlFor={`comment-${project.id}`}>What should change?</label>
              <textarea id={`comment-${project.id}`} className="textarea" maxLength={MAX_COMMENT} value={choice.comment}
                onChange={(e) => onChoice({ approved: false, comment: e.target.value })}
                placeholder="e.g. Slide 3: the dose should say twice a day." />
            </>
          )}
        </div>
      )}
    </section>
  );
}

// The page behind the approval email's link: public, no sign-in, no app chrome.
export default function ReviewApproval() {
  const { token } = useParams();
  const [review, setReview] = useState(null);
  const [problem, setProblem] = useState(null);
  const [choices, setChoices] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    approvalsApi.review.get(token).then(setReview).catch((e) => setProblem(linkProblem(e)));
  }, [token]);

  const pending = (review?.items || []).filter((i) => i.decision === 'pending');
  const ready = pending.filter((i) => choices[i.project.id]);
  const missingComment = ready.some((i) => choices[i.project.id].approved === false && !choices[i.project.id].comment.trim());

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const decisions = ready.map((i) => {
        const c = choices[i.project.id];
        return { project_id: i.project.id, approved: c.approved, ...(c.approved ? {} : { comment: c.comment.trim() }) };
      });
      setReview(await approvalsApi.review.decide(token, decisions));
      setChoices({});
      setDone(true);
    } catch (e) {
      const status = e?.response?.status;
      if (status === 404 || status === 410) setProblem(linkProblem(e));
      else setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const doctor = review?.doctor;
  return (
    <div className="review-page">
      <header className="review-head">
        <img src="/assets/greymatter-lockup.png" alt="GreyMatter" className="review-brand" />
        <span className="kicker">Content approval</span>
      </header>
      <main className="review-main">
        {!review && !problem && <Loader label="Loading the content…" />}
        {problem && (
          <section className="card review-problem">
            <h1 className="card-title-lg" style={{ marginTop: 0 }}>{problem[0]}</h1>
            <p className="body mt-8">{problem[1]}</p>
          </section>
        )}
        {review && !problem && (
          <>
            <section className="review-intro">
              <span className="kicker kicker-brand">For {doctor?.name || 'the doctor'}</span>
              <h1 className="review-title">
                {review.items.length === 1 ? 'Review this content' : `Review ${review.items.length} pieces of content`}
              </h1>
              <p className="body mt-8">
                Check each one for clinical accuracy, then approve it or say what should change. Approved content can be published.
                {review.expires_at ? ` This link works until ${longDate(review.expires_at)}.` : ''}
              </p>
              {review.message && (
                <div className="banner mt-12"><b>Message:</b> {review.message}</div>
              )}
            </section>

            {review.items.map((item) => (
              <ReviewItem key={item.project.id} item={item} doctor={doctor} choice={choices[item.project.id]}
                onChoice={(c) => setChoices((all) => ({ ...all, [item.project.id]: c }))} />
            ))}

            {pending.length > 0 ? (
              <section className="review-submit">
                {error && <div className="banner banner-error">{error}</div>}
                {missingComment && <p className="note">Say what should change for each project you send back.</p>}
                <button className="btn btn-primary btn-block btn-lg" disabled={busy || !ready.length || missingComment} onClick={submit}>
                  {busy ? 'Sending…' : ready.length === pending.length || !ready.length
                    ? 'Submit decisions' : `Submit ${ready.length} of ${pending.length} decisions`}
                </button>
              </section>
            ) : (
              <div className="banner review-done" role="status">
                {done ? 'Thank you. Your decisions have been sent.' : 'Every item here has already been decided. Thank you.'}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
