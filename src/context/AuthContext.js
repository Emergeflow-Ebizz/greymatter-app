import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { refreshSession, tokenStore } from '../api/client';
import { authApi, usersApi } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // True until we know whether the browser still has a session (the refresh cookie).
  const [booting, setBooting] = useState(true);

  // Local-only: used when the server has already ended the session (failed refresh).
  const clearLocalSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  // Signing out also ends the session on the server and clears the refresh cookie; the local
  // sign-out never waits on or fails because of that call.
  const logout = useCallback(() => {
    const { access } = tokenStore;
    authApi.logout(access).catch(() => {});
    clearLocalSession();
  }, [clearLocalSession]);

  const refreshUser = useCallback(async () => {
    const me = await usersApi.me();
    setUser(me);
    return me;
  }, []);

  // On start, the access token is gone (it was only in memory): the refresh cookie, if the
  // browser still has one, gets a new one. A 401 (or any failure) means signed out.
  useEffect(() => {
    let cancelled = false;
    refreshSession()
      .then(() => (cancelled ? null : refreshUser()))
      .catch(() => { if (!cancelled) clearLocalSession(); })
      .finally(() => { if (!cancelled) setBooting(false); });
    window.addEventListener('ms:logout', clearLocalSession);
    return () => {
      cancelled = true;
      window.removeEventListener('ms:logout', clearLocalSession);
    };
  }, [refreshUser, clearLocalSession]);

  // Resolves to { user } when signed in, or { twoFactor: {challenge_id, email_hint,
  // resend_after, detail} } when the account needs the emailed code first.
  const login = async (email, password) => {
    try {
      tokenStore.set(await authApi.login(email, password));
    } catch (err) {
      const body = err?.response?.data;
      if (err?.response?.status === 401 && body?.code === 'two_factor_required') return { twoFactor: body };
      throw err;
    }
    return { user: await refreshUser() };
  };

  const verifyLogin = async (challengeId, code) => {
    tokenStore.set(await authApi.verifyLogin(challengeId, code));
    return refreshUser();
  };

  // Step 1 of sign-up: resolves to the emailed-code challenge; no account exists yet.
  const register = (payload) => authApi.register(payload);

  // Step 2: the code creates the account and signs it in.
  const verifyRegistration = async (challengeId, code) => {
    tokenStore.set(await authApi.verifyRegistration(challengeId, code));
    return refreshUser();
  };

  return (
    <AuthContext.Provider value={{ user, setUser, booting, login, verifyLogin, register, verifyRegistration, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
