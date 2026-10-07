import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { tokenStore } from '../api/client';
import { authApi, usersApi } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // True until we know whether a stored token is still valid.
  const [booting, setBooting] = useState(Boolean(tokenStore.access));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await usersApi.me();
    setUser(me);
    return me;
  }, []);

  useEffect(() => {
    if (tokenStore.access) {
      refreshUser()
        .catch(logout)
        .finally(() => setBooting(false));
    }
    window.addEventListener('ms:logout', logout);
    return () => window.removeEventListener('ms:logout', logout);
  }, [refreshUser, logout]);

  const login = async (email, password) => {
    tokenStore.set(await authApi.login(email, password));
    return refreshUser();
  };

  const register = async (payload) => {
    tokenStore.set(await authApi.register(payload));
    return refreshUser();
  };

  return (
    <AuthContext.Provider value={{ user, setUser, booting, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
