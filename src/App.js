import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Login from './components/Login';
import Register from './components/Register';
import Home from './components/Home';
import WeeklyPlan from './components/WeeklyPlan';
import Create from './components/Create';
import Projects from './components/Projects';
import ProjectDetail from './components/ProjectDetail';
import ContentStudio from './components/ContentStudio';
import Loader from './components/Loader';
import Settings from './components/Settings';
import SettingsSection from './components/SettingsSection';
import TemplateGallery from './components/templates/TemplateGallery';
import ReviewApproval from './components/ReviewApproval';
import { ForgotPassword, ResetPassword } from './components/PasswordReset';
import './styles/global.css';

function Protected({ children }) {
  const { user, booting } = useAuth();
  const location = useLocation();
  if (booting) return <div className="boot"><Loader label="Opening DoCore…" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

function PublicOnly({ children }) {
  const { user, booting } = useAuth();
  if (booting) return <div className="boot"><Loader label="Opening DoCore…" /></div>;
  return user ? <Navigate to="/home" replace /> : children;
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
            <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
            <Route path="/home" element={<Protected><Home /></Protected>} />
            <Route path="/weekly-plan" element={<Protected><WeeklyPlan /></Protected>} />
            <Route path="/create" element={<Protected><Create /></Protected>} />
            <Route path="/projects" element={<Protected><Projects /></Protected>} />
            <Route path="/projects/:id" element={<Protected><ProjectDetail /></Protected>} />
            <Route path="/projects/:id/studio" element={<Protected><ContentStudio /></Protected>} />
            <Route path="/settings" element={<Protected><Settings /></Protected>} />
            <Route path="/settings/:section" element={<Protected><SettingsSection /></Protected>} />
            {/* Public: the doctor's approval link from email. No sign-in, no app chrome. */}
            <Route path="/review/:token" element={<ReviewApproval />} />
            {/* Public: forgotten password, and the page behind the emailed reset link. */}
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            {/* Development only: every carousel template with its sample content. */}
            {process.env.NODE_ENV === 'development' && <Route path="/dev/templates" element={<TemplateGallery />} />}
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
        </Router>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
