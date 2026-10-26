import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { tokenStore } from '../api/client';
import { api } from '../api';

const AuthContext = createContext(null);

const NOT_ADMIN = "This account doesn't have admin access.";

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  // True until we know whether a stored token is still valid.
  const [booting, setBooting] = useState(Boolean(tokenStore.access));

  const logout = useCallback(() => {
    tokenStore.clear();
    setAdmin(null);
  }, []);

  // Only accounts the backend marks as admin get into the portal.
  const loadAdmin = useCallback(async () => {
    const me = await api.me();
    if (me.role !== 'admin') throw new Error(NOT_ADMIN);
    setAdmin(me);
    return me;
  }, []);

  useEffect(() => {
    if (tokenStore.access) {
      loadAdmin()
        .catch(logout)
        .finally(() => setBooting(false));
    }
    window.addEventListener('msa:logout', logout);
    return () => window.removeEventListener('msa:logout', logout);
  }, [loadAdmin, logout]);

  const login = async (email, password) => {
    tokenStore.set(await api.login(email, password));
    try {
      return await loadAdmin();
    } catch (err) {
      logout();
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ admin, booting, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
