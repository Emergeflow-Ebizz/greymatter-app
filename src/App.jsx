import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Login from './pages/Login';
import Users from './pages/Users';
import UserDetail from './pages/UserDetail';
import AiUsage from './pages/AiUsage';

function Protected({ children }) {
  const { admin, booting } = useAuth();
  const location = useLocation();
  if (booting) return <div className="boot"><div className="spinner" /></div>;
  if (!admin) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

function PublicOnly({ children }) {
  const { admin, booting } = useAuth();
  if (booting) return <div className="boot"><div className="spinner" /></div>;
  return admin ? <Navigate to="/users" replace /> : children;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
            <Route path="/users" element={<Protected><Users /></Protected>} />
            <Route path="/users/:id" element={<Protected><UserDetail /></Protected>} />
            <Route path="/ai-usage" element={<Protected><AiUsage /></Protected>} />
            <Route path="*" element={<Navigate to="/users" replace />} />
          </Routes>
        </Router>
      </ToastProvider>
    </AuthProvider>
  );
}
