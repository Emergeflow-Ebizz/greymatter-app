import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from './Layout';
import { AcceptFirstDialog } from './Dialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { projectsApi, weeklyPlanApi } from '../api';
import { errorMessage } from '../api/client';
import {
  DAY_NAMES, DAY_SHORT, applySwaps, dayStatus, daySubtitle, dayTitle, greeting, projectTypesLabel, relativeTime,
  statusClass, statusInk, todayIndex,
} from '../lib/format';
import { ChevronRightIcon } from './Icons';
import Loader from './Loader';

export default function Home() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [plan, setPlan] = useState(null);
  const [projects, setProjects] = useState([]);
  const [busyDay, setBusyDay] = useState(null);
  const [notice, setNotice] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState('');

  // Loaded separately: projects show at once, while this week's plan (built from a news
  // search the first time each week, about a minute) fills in when it's ready.
  useEffect(() => {
    weeklyPlanApi.get().then(setPlan).catch((e) => { setPlan(false); setError(errorMessage(e)); });
    projectsApi.list().then(setProjects).catch((e) => setError(errorMessage(e)));
  }, []);

  const today = todayIndex();
  const days = plan ? applySwaps(plan) : [];
  const todayDay = days.find((d) => d.day_index === today);
  const thisWeek = days.filter((d) => d.day_index >= today).slice(0, 3);
  const pending = projects.filter((p) => p.status === 'In Review');
  // Next day in the plan still waiting on a decision, as on mobile.
  const suggestion = days.find((d) => d.status === 'Suggested' && d.id !== todayDay?.id);

  const updateDay = async (day, call, message) => {
    setBusyDay(day.id);
    try {
      setPlan(await call(day.id));
      toast(message);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyDay(null);
    }
  };

  const startFromDay = (day) => {
    navigate('/create', { state: { topic: day.topic, dayId: day.id } });
    toast('Topic prefilled in Create.');
  };

  const createToday = () => (todayDay.status === 'Accepted' ? startFromDay(todayDay) : setNotice(true));

  const acceptAndContinue = async () => {
    setAccepting(true);
    try {
      await weeklyPlanApi.accept(todayDay.id);
      startFromDay(todayDay);
    } catch (e) {
      toast.error(errorMessage(e));
      setAccepting(false);
    }
  };

  return (
    <Layout kicker={[user?.specialization, user?.clinic_name].filter(Boolean).join(' · ')} title="Home">
      {error && <div className="banner banner-error">{error}</div>}

      <section className="hero">
        <div className="hero-hello">{greeting()},</div>
        <div className="hero-name">{user?.name}</div>
        <div className="hero-chips">
          {user?.specialization && <span className="hero-chip">{user.specialization}</span>}
          <span className="hero-chip">{user?.plan_tier} plan</span>
        </div>
      </section>

      {plan === null && (
        <section className="card card-shadow">
          <Loader label="Getting this week's plan ready…" sub="We're reading this week's health news in your specialty. The first visit each week takes about a minute; the rest of Home is ready to use." />
        </section>
      )}

      {todayDay && (
        <section className="card card-shadow">
          <span className="kicker" style={{ marginBottom: 10 }}>Today's content · {DAY_NAMES[today]}</span>
          <h2 className="card-title-lg" style={{ marginTop: 0 }}>{dayTitle(todayDay)}</h2>
          {daySubtitle(todayDay) && <p className="body mt-4">{daySubtitle(todayDay)}</p>}
          <div className="row mt-12">
            <span className={statusClass(dayStatus(todayDay))} style={{ padding: '5px 10px', fontSize: 11.5 }}>
              {dayStatus(todayDay)}
            </span>
          </div>
          <button className="btn btn-primary btn-block btn-md mt-14" onClick={createToday}>Create content</button>
        </section>
      )}

      {thisWeek.length > 0 && (
        <section className="card card-shadow">
          <div className="card-head" style={{ marginBottom: 12 }}>
            <h3 className="card-title">This week</h3>
            <button className="link-btn" onClick={() => navigate('/weekly-plan')}>View weekly plan</button>
          </div>
          {thisWeek.map((d) => (
            <button key={d.id} className="week-row" onClick={() => navigate('/weekly-plan')}>
              <span className="week-day">{DAY_SHORT[d.day_index]}</span>
              <span className="week-topic">{dayTitle(d)}</span>
              <span className={`week-status ${statusInk(dayStatus(d))}`}>{dayStatus(d)}</span>
            </button>
          ))}
        </section>
      )}

      {suggestion && (
        <section className="suggest">
          <span className="kicker kicker-green" style={{ marginBottom: 8 }}>Suggested topic</span>
          <h3 className="item-title" style={{ marginTop: 0 }}>{dayTitle(suggestion)}</h3>
          <p className="body mt-6">
            {suggestion.source_description
              || `Planned for ${DAY_NAMES[suggestion.day_index]}. Accept it to add it to this week's content.`}
          </p>
          <div className="row gap-8" style={{ marginTop: 13 }}>
            <button
              className="btn btn-primary grow"
              disabled={busyDay === suggestion.id}
              onClick={() => updateDay(suggestion, weeklyPlanApi.accept,
                `${DAY_NAMES[suggestion.day_index]}'s idea accepted.`)}
            >
              {busyDay === suggestion.id ? 'Saving…' : 'Use this topic'}
            </button>
            <button
              className="btn btn-shuffle"
              disabled={busyDay === suggestion.id}
              onClick={() => updateDay(suggestion, weeklyPlanApi.regenerate, 'New topic suggested.')}
            >
              Shuffle
            </button>
          </div>
        </section>
      )}

      <section className="card card-shadow">
        <div className="card-head">
          <h3 className="card-title">Pending approval</h3>
          <span className="pill pill-count">{pending.length}</span>
        </div>
        {pending.length === 0 ? (
          <div className="empty-dashed">Nothing waiting on you. Approved content moves to Projects.</div>
        ) : (
          <div className="mt-12">
            {pending.map((p) => (
              <button key={p.id} className="tile" onClick={() => navigate(`/projects/${p.id}`)}>
                <div>
                  <div className="row-title">{p.name}</div>
                  <div className="row-sub">
                    {projectTypesLabel(p)} · {p.language} · {relativeTime(p.updated_at)}
                  </div>
                </div>
                <ChevronRightIcon width={18} height={18} strokeWidth={2} />
              </button>
            ))}
          </div>
        )}
      </section>

      {projects.length > 0 && (
        <section className="card card-shadow">
          <div className="card-head" style={{ marginBottom: 6 }}>
            <h3 className="card-title">Recent projects</h3>
            <button className="link-btn" onClick={() => navigate('/projects')}>All</button>
          </div>
          {projects.slice(0, 3).map((p) => (
            <button key={p.id} className="line-row" onClick={() => navigate(`/projects/${p.id}`)}>
              <div>
                <div className="row-title">{p.name}</div>
                <div className="row-sub">{projectTypesLabel(p)} · {relativeTime(p.updated_at)}</div>
              </div>
              <span className={statusClass(p.status)}>{p.status}</span>
            </button>
          ))}
        </section>
      )}

      {notice && todayDay && (
        <AcceptFirstDialog
          dayName={DAY_NAMES[today]}
          topic={dayTitle(todayDay)}
          busy={accepting}
          onAccept={acceptAndContinue}
          onClose={() => setNotice(false)}
        />
      )}
    </Layout>
  );
}
