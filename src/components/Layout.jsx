import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { MOCK } from '../api';
import Avatar from './Avatar';
import { ChevronLeftIcon, LogoutIcon, SparkIcon, UsersIcon } from './Icons';

const NAV = [
  { to: '/users', label: 'Users', Icon: UsersIcon },
  { to: '/ai-usage', label: 'AI usage', Icon: SparkIcon },
];

export default function Layout({ kicker, title, onBack, actions, children }) {
  const navigate = useNavigate();
  const { admin, logout } = useAuth();

  const signOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img src="/assets/emergeflow-mark.png" alt="" className="brand-mark" />
          <span>MedScribe</span>
          <span className="admin-badge">Admin</span>
        </div>
        <nav className="nav">
          {NAV.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Icon />
              <span>{label}</span>
            </NavLink>
          ))}
          <button className="nav-item nav-signout" onClick={signOut}>
            <LogoutIcon />
            <span>Sign out</span>
          </button>
        </nav>
        {admin && (
          <div className="signed-in">
            <span className="kicker">Signed in</span>
            <div className="signed-in-row">
              <Avatar user={admin} />
              <div>
                <div className="signed-in-name">{admin.name}</div>
                <div className="signed-in-meta">{admin.email}</div>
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
          {actions && <div className="topbar-actions">{actions}</div>}
        </header>
        <div className="scroll">
          <div className="content">
            {MOCK && (
              <div className="banner banner-warn">
                Mock data. Set VITE_ADMIN_MOCK=false in .env.local to use the MedScribe API.
              </div>
            )}
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
