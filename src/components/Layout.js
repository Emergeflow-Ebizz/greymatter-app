import { useCallback, useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { notificationsApi, trendingApi, weeklyPlanApi } from '../api';
import { errorMessage } from '../api/client';
import { clearSwaps, planLabel, relativeTime, shortDate } from '../lib/format';
import Avatar from './Avatar';
import Dialog from './Dialog';
import {
  BellIcon, CalendarIcon, CheckIcon, ChevronLeftIcon, CloseIcon, FolderIcon, HomeIcon, PanelIcon, PlusIcon, SettingsIcon, TrendingIcon,
} from './Icons';
import '../styles/app.css';
import Loader from './Loader';

const NAV = [
  { to: '/home', label: 'Home', Icon: HomeIcon },
  { to: '/weekly-plan', label: 'Weekly Plan', Icon: CalendarIcon },
  { to: '/create', label: 'Create', Icon: PlusIcon, boxed: true },
  { to: '/projects', label: 'Projects', Icon: FolderIcon },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
];

// The sidebar's collapsed state is a per-browser convenience, remembered across pages.
const COLLAPSED_KEY = 'medscribe.sidebarCollapsed';
const readCollapsed = () => {
  try { return localStorage.getItem(COLLAPSED_KEY) === '1'; } catch { return false; }
};

// Where each notification's go_target leads.
const GO_TARGETS = {
  pricing: '/settings/pricing',
  project: '/projects',
  review: '/projects?status=In%20Review',
  preview: '/projects',
};

function TrendingDialog({ onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [topics, setTopics] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // The topic picked in the list; "Use this topic" then plans it.
  const [pickedId, setPickedId] = useState(null);

  useEffect(() => {
    trendingApi.list().then(setTopics).catch((e) => setError(errorMessage(e)));
  }, []);

  const picked = topics?.find((t) => t.id === pickedId) || null;

  // Plans seven days on the trend from the next open day (days already done stay), then
  // shows the plan.
  const use = async (t) => {
    setBusy(true);
    try {
      const { plan, next_week: nextWeek, planned, already_planned: alreadyPlanned } = await weeklyPlanApi.addTrending(t.id);
      [plan, nextWeek].forEach((p) => p && clearSwaps(p.id));
      const first = planned[0];
      const last = planned[planned.length - 1];
      onClose();
      navigate('/weekly-plan');
      toast(alreadyPlanned
        ? `"${t.topic}" is already planned, from ${shortDate(first.date)}.`
        : `Planned ${planned.length} days on "${t.topic}": ${shortDate(first.date)} to ${shortDate(last.date)}.`);
    } catch (e) {
      setBusy(false);
      if (e?.response?.status === 409) {
        // No open days left to plan - fall back to starting content from it.
        toast.error(errorMessage(e));
        onClose();
        navigate('/create', { state: { topic: t.topic } });
      } else {
        toast.error(errorMessage(e));
      }
    }
  };

  return (
    <>
      <Dialog onClose={busy ? () => {} : onClose} wide label="Trending topics">
        <div className="card-head">
          <div>
            <span className="kicker kicker-brand">This week in your specialty</span>
            <h3 className="dialog-title mt-4">Top trending topics</h3>
          </div>
          <button className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
            <CloseIcon width={15} height={15} />
          </button>
        </div>
        <p className="meta" style={{ margin: '6px 0 12px' }}>
          Real health news picked for you this week (other doctors see different stories). Pick one to plan the next 7 open days around it: days you've already done stay as they are. 2 credits.
        </p>
        {error && <div className="banner banner-error">{error}</div>}
        {/* The first look each week searches the news, which can take a little while. */}
        {!topics && !error && <Loader label="Finding this week's news for your specialty…" size={72} />}
        {topics?.length === 0 && <p className="fine">No trending topics right now.</p>}
        <div className="dialog-list">
          {topics?.map((t, i) => {
            const on = t.id === pickedId;
            return (
              <button key={t.id} className={`trend-row ${on ? 'on' : ''} ${t.selected ? 'added' : ''}`} disabled={busy}
                aria-pressed={on} onClick={() => setPickedId(on ? null : t.id)}>
                <span className="trend-check" aria-hidden="true">
                  {(on || t.selected) && <CheckIcon width={13} height={13} strokeWidth={3} />}
                </span>
                <span className="trend-rank">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <div className="trend-topic">
                    {t.topic}
                    {t.hot && <span className="pill pill-hot">Hot</span>}
                  </div>
                  {t.description && <div className="trend-desc">{t.description}</div>}
                  <div className="trend-genre">{t.genre}</div>
                  {t.selected && <div className="trend-added">Added to plan</div>}
                </div>
                {t.growth && <span className="pill pill-growth">{t.growth}</span>}
              </button>
            );
          })}
        </div>
        {topics?.length > 0 && (
          <div className="dialog-foot">
            <button className="btn btn-primary btn-block btn-md" disabled={!picked || busy} onClick={() => use(picked)}>
              {busy ? 'Planning…' : 'Use this topic'}
            </button>
          </div>
        )}
      </Dialog>
      {/* Writing the series and filling the plan can take a little while. */}
      {busy && <Loader overlay label="Planning your week…" sub="Writing seven days of topics on this trend and adding them to your weekly plan. This can take up to a minute." />}
    </>
  );
}

function NotificationsDialog({ items, onRead, onReadAll, onClose }) {
  const navigate = useNavigate();

  const open = (n) => {
    if (!n.read) onRead(n.id);
    onClose();
    navigate(GO_TARGETS[n.go_target] || '/projects');
  };

  return (
    <Dialog onClose={onClose} wide label="Notifications">
      <div className="card-head" style={{ marginBottom: 12 }}>
        <h3 className="dialog-title" style={{ margin: 0, fontSize: 17 }}>Notifications</h3>
        {items.some((n) => !n.read) && <button className="link-btn" onClick={onReadAll}>Mark all read</button>}
      </div>
      <div className="dialog-list">
        {items.length === 0 && <div className="empty-dashed" style={{ marginTop: 0 }}>You're all caught up.</div>}
        {items.map((n) => (
          <button key={n.id} className={`notif ${n.read ? '' : 'unread'}`} onClick={() => open(n)}>
            <span className="notif-dot" />
            <div>
              <div className="notif-text">{n.text}</div>
              <div className="notif-meta">
                {relativeTime(n.created_at)}{n.action_label ? ` · ${n.action_label}` : ''}
              </div>
            </div>
          </button>
        ))}
      </div>
      <button
        className="btn btn-secondary btn-block btn-md mt-12"
        onClick={() => { onClose(); navigate('/settings/notifications'); }}
      >
        Notification settings
      </button>
    </Dialog>
  );
}

// `fill`: the page takes exactly the viewport height and scrolls inside itself (the Content
// Studio's side columns) instead of the whole page scrolling. Desktop only - see app.css.
export default function Layout({ kicker, title, onBack, full = false, fill = false, children }) {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggleSidebar = () => setCollapsed((c) => {
    try { localStorage.setItem(COLLAPSED_KEY, c ? '0' : '1'); } catch { /* still toggles for this page */ }
    return !c;
  });
  const [overlay, setOverlay] = useState(null);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    notificationsApi.list().then(setNotifications).catch(() => {});
  }, []);

  const markRead = useCallback(async (id) => {
    setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try { await notificationsApi.markRead(id); } catch { /* list is re-fetched on next page */ }
  }, []);

  const markAllRead = () => notifications.filter((n) => !n.read).forEach((n) => markRead(n.id));
  const close = useCallback(() => setOverlay(null), []);
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className={`shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <img src="/assets/docore-mark.png" alt="" className="brand-mark" />
          <span className="brand-name"><img src="/assets/docore-wordmark.png" alt="DoCore" className="brand-wordmark" /></span>
          <button type="button" className="sidebar-toggle" onClick={toggleSidebar} aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <PanelIcon width={18} height={18} />
          </button>
        </div>
        <nav className="nav">
          {NAV.map(({ to, label, Icon, boxed }) => (
            <NavLink key={to} to={to} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              {boxed ? <span className="nav-plus"><Icon width={16} height={16} /></span> : <Icon />}
              <span className="nav-label">{label}</span>
            </NavLink>
          ))}
        </nav>
        {user && (
          <div className="signed-in" title={collapsed ? `${user.name} · ${planLabel(user)}` : undefined}>
            <span className="kicker">Signed in</span>
            <div className="signed-in-row">
              <Avatar user={user} />
              <div>
                <div className="signed-in-name">{user.name}</div>
                <div className="signed-in-meta">
                  {[user.specialization, planLabel(user)].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>
          </div>
        )}
      </aside>

      <main className="main">
        <header className="topbar">
          {onBack && (
            <button className="icon-btn topbar-back" onClick={onBack} aria-label="Back">
              <ChevronLeftIcon width={18} height={18} strokeWidth={2} />
            </button>
          )}
          <div className="topbar-title">
            {kicker && <span className="kicker">{kicker}</span>}
            <h1 className="page-title">{title}</h1>
          </div>
          <div className="topbar-actions">
            <button className="btn btn-secondary trending-btn" aria-label="Trending topics" onClick={() => setOverlay('trending')}>
              <TrendingIcon width={18} height={18} strokeWidth={1.9} /> <span>Trending</span>
            </button>
            <button className="icon-btn" aria-label="Notifications" onClick={() => setOverlay('notifications')}>
              <BellIcon width={19} height={19} />
              {unread > 0 && <span className="badge-dot">{unread}</span>}
            </button>
          </div>
        </header>
        <div className={`scroll ${fill ? 'scroll-fill' : ''}`}>
          <div className={`content ${full ? 'content-full' : ''} ${fill ? 'content-fill' : ''}`}>{children}</div>
        </div>
      </main>

      {overlay === 'trending' && <TrendingDialog onClose={close} />}
      {overlay === 'notifications' && (
        <NotificationsDialog items={notifications} onRead={markRead} onReadAll={markAllRead} onClose={close} />
      )}
    </div>
  );
}
