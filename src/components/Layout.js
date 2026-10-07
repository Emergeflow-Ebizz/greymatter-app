import { useCallback, useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { notificationsApi, trendingApi } from '../api';
import { errorMessage } from '../api/client';
import { relativeTime } from '../lib/format';
import Avatar from './Avatar';
import Dialog from './Dialog';
import {
  BellIcon, CalendarIcon, ChevronLeftIcon, CloseIcon, FolderIcon, HomeIcon, PlusIcon, SettingsIcon, TrendingIcon,
} from './Icons';
import '../styles/app.css';

const NAV = [
  { to: '/home', label: 'Home', Icon: HomeIcon },
  { to: '/weekly-plan', label: 'Weekly Plan', Icon: CalendarIcon },
  { to: '/create', label: 'Create', Icon: PlusIcon, boxed: true },
  { to: '/projects', label: 'Projects', Icon: FolderIcon },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
];

// Where each notification's go_target leads.
const GO_TARGETS = {
  pricing: '/settings/pricing',
  project: '/projects',
  review: '/projects?status=In%20Review',
  preview: '/projects',
};

function TrendingDialog({ onClose }) {
  const navigate = useNavigate();
  const [topics, setTopics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    trendingApi.list().then(setTopics).catch((e) => setError(errorMessage(e)));
  }, []);

  const pick = (t) => {
    onClose();
    navigate('/create', { state: { topic: t.topic } });
  };

  return (
    <Dialog onClose={onClose} wide label="Trending topics">
      <div className="card-head">
        <div>
          <span className="kicker kicker-brand">This week in your specialty</span>
          <h3 className="dialog-title mt-4">Top trending topics</h3>
        </div>
        <button className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
          <CloseIcon width={15} height={15} />
        </button>
      </div>
      <p className="meta" style={{ margin: '6px 0 12px' }}>Pick a topic to start a new piece of content around it.</p>
      {error && <div className="banner banner-error">{error}</div>}
      {!topics && !error && <p className="fine">Loading…</p>}
      {topics?.length === 0 && <p className="fine">No trending topics right now.</p>}
      <div className="dialog-list">
        {topics?.map((t, i) => (
          <button key={t.id} className="trend-row" onClick={() => pick(t)}>
            <span className="trend-rank">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <div className="trend-topic">{t.topic}</div>
              <div className="trend-genre">{t.genre}</div>
            </div>
            <span className="pill pill-growth">{t.growth}</span>
          </button>
        ))}
      </div>
    </Dialog>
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

export default function Layout({ kicker, title, onBack, full = false, children }) {
  const { user } = useAuth();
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
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img src="/assets/emergeflow-mark.png" alt="" className="brand-mark" />
          <span>MedScribe</span>
        </div>
        <nav className="nav">
          {NAV.map(({ to, label, Icon, boxed }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              {boxed ? <span className="nav-plus"><Icon width={16} height={16} /></span> : <Icon />}
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        {user && (
          <div className="signed-in">
            <span className="kicker">Signed in</span>
            <div className="signed-in-row">
              <Avatar user={user} />
              <div>
                <div className="signed-in-name">{user.name}</div>
                <div className="signed-in-meta">
                  {[user.specialization, `${user.plan_tier} plan`].filter(Boolean).join(' · ')}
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
        <div className="scroll">
          <div className={`content ${full ? 'content-full' : ''}`}>{children}</div>
        </div>
      </main>

      {overlay === 'trending' && <TrendingDialog onClose={close} />}
      {overlay === 'notifications' && (
        <NotificationsDialog items={notifications} onRead={markRead} onReadAll={markAllRead} onClose={close} />
      )}
    </div>
  );
}
