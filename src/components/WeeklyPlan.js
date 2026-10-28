import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Layout from './Layout';
import { AcceptFirstDialog } from './Dialog';
import { useToast } from '../context/ToastContext';
import { weeklyPlanApi } from '../api';
import { errorMessage } from '../api/client';
import {
  DAY_NAMES, DAY_SHORT, applySwaps, dayStatus, daySubtitle, dayTitle, saveSwap, statusClass, todayIndex, weekRange,
} from '../lib/format';
import Loader from './Loader';

export default function WeeklyPlan() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [plan, setPlan] = useState(null);
  const [hoverDay, setHoverDay] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [, setSwapVersion] = useState(0);
  // Next week as it stands: the days a trending series ran into (null when none).
  const [nextWeek, setNextWeek] = useState(null);

  // Refetch on every visit, including a re-navigation to this page after a trending topic
  // was added to the plan from the top bar.
  useEffect(() => {
    weeklyPlanApi.get().then(setPlan).catch((e) => setError(errorMessage(e)));
    weeklyPlanApi.next().then(setNextWeek).catch(() => setNextWeek(null));
  }, [location.key]);

  if (!plan) {
    return (
      <Layout kicker="This week" title="Weekly plan">
        {error ? <div className="banner banner-error">{error}</div> : (
          <Loader label="Loading your plan…" sub="A new week searches the latest health news first, which can take up to a minute." />
        )}
      </Layout>
    );
  }

  const days = applySwaps(plan);
  const today = todayIndex();
  const accepted = days.filter((d) => d.status === 'Accepted').length;
  const { kicker, range } = weekRange(plan.week_start);

  const run = async (key, call, success) => {
    setBusy(key);
    try {
      const updated = await call();
      setPlan(updated);
      if (success) toast(success);
      return updated;
    } catch (e) {
      toast.error(errorMessage(e));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const startFromDay = (day) => {
    navigate('/create', { state: { topic: day.topic, dayId: day.id } });
    toast('Topic prefilled in Create.');
  };

  const accept = (d) =>
    run(`accept-${d.id}`, () => weeklyPlanApi.accept(d.id),
      `${DAY_NAMES[d.day_index]}'s idea accepted. Content is not approved yet.`);

  const shift = (from, to) => {
    saveSwap(plan.id, days, from, to);
    setHoverDay(null);
    setSwapVersion((v) => v + 1);
    const touchesToday = from === today || to === today;
    toast(`${DAY_NAMES[from]} → ${DAY_NAMES[to]}${touchesToday ? " · today's content updated" : ''}`);
  };

  return (
    <Layout kicker={kicker} title="Weekly plan">
      <p className="body">Week of {range} · {accepted} of {days.length} ideas accepted</p>
      <div className="banner">
        Accepting only confirms that day's idea so you can generate content for it. Content approval happens later, on the review screen.
      </div>

      {days.map((d) => {
        const status = dayStatus(d);
        const isAccepted = d.status === 'Accepted';
        return (
          <section
            key={d.id}
            className={`day-card status-${status.toLowerCase()}`}
            onMouseEnter={() => setHoverDay(d.id)}
            onMouseLeave={() => setHoverDay(null)}
          >
            <div className="card-head">
              <div className="row gap-8">
                <span className="day-name">{DAY_NAMES[d.day_index]}</span>
                {d.day_index === today && <span className="pill pill-today">Today</span>}
                {d.trend_id && <span className="pill pill-series" title="Part of a 7-day series on a trending topic">Series · {d.label}</span>}
              </div>
              <span className={statusClass(status)}>{status}</span>
            </div>
            <h3 className="item-title">{dayTitle(d)}</h3>
            {daySubtitle(d) && (
              <p className="meta">
                {d.source_url ? (
                  <a href={d.source_url} target="_blank" rel="noreferrer">{daySubtitle(d)}</a>
                ) : daySubtitle(d)}
              </p>
            )}

            <div className="row gap-8 wrap" style={{ marginTop: 13 }}>
              <button
                className={`btn btn-sm ${isAccepted ? 'btn-accepted' : 'btn-primary'}`}
                disabled={isAccepted || busy === `accept-${d.id}`}
                style={isAccepted ? { opacity: 0.85, cursor: 'default' } : undefined}
                onClick={() => accept(d)}
              >
                {isAccepted ? 'Idea accepted' : 'Accept idea'}
              </button>
              <button
                className="btn btn-sm btn-secondary"
                disabled={busy === `regen-${d.id}`}
                onClick={() => run(`regen-${d.id}`, () => weeklyPlanApi.regenerate(d.id),
                  `New suggestion for ${DAY_NAMES[d.day_index]}.`)}
              >
                {busy === `regen-${d.id}` ? 'Regenerating…' : 'Regenerate'}
              </button>
              <button
                className="btn btn-sm btn-tinted"
                onClick={() => (isAccepted ? startFromDay(d) : setNotice(d))}
              >
                Create content
              </button>
            </div>

            {hoverDay === d.id && (
              <div className="shift">
                <span className="day-name">Shift this day to</span>
                <div className="row gap-7 wrap">
                  {DAY_SHORT.map((label, i) =>
                    i === d.day_index ? null : (
                      <button key={label} className="shift-btn" onClick={() => shift(d.day_index, i)}>{label}</button>
                    )
                  )}
                </div>
                <p className="fine">
                  Swaps both days. Moving {DAY_NAMES[today]}'s content also updates today's card on Home.
                </p>
              </div>
            )}
          </section>
        );
      })}

      {nextWeek?.days?.length > 0 && (
        <section className="card next-week">
          <span className="kicker">Next week · {weekRange(nextWeek.week_start).range}</span>
          <p className="meta" style={{ margin: '4px 0 10px' }}>
            Your trending series continues here. The rest of next week is planned from the news when it starts.
          </p>
          {nextWeek.days.map((d) => (
            <div key={d.id} className="next-week-row">
              <span className="day-name">{DAY_NAMES[d.day_index]}</span>
              <span className="next-week-topic">{dayTitle(d)}</span>
              {d.trend_id && <span className="pill pill-series">{d.label}</span>}
            </div>
          ))}
        </section>
      )}

      {notice && (
        <AcceptFirstDialog
          dayName={DAY_NAMES[notice.day_index]}
          topic={dayTitle(notice)}
          busy={busy === `accept-${notice.id}`}
          onClose={() => setNotice(null)}
          onAccept={async () => {
            const updated = await run(`accept-${notice.id}`, () => weeklyPlanApi.accept(notice.id));
            if (updated) startFromDay(notice);
          }}
        />
      )}
    </Layout>
  );
}
