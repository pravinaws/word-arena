import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';
import { disconnectArenaSocket } from '../lib/socket';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: 'player' | 'moderator' | 'admin';
  referralCode: string;
  displayName: string;
  level: number;
  currentStage?: number;
  trophies?: number;
  xp: number;
  isPro?: boolean;
  coinBalance: number;
  gemBalance?: number;
  playChances?: number;
  mustChangePassword?: boolean;
  totalMatches?: number;
  totalWins?: number;
  bestStreak?: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  loginSuccess: (token: string, user: AuthUser) => void;
  refreshUser: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const cached = localStorage.getItem('wra_user');
      return cached ? (JSON.parse(cached) as AuthUser) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const persistUser = (u: AuthUser | null) => {
    setUser(u);
    if (u) localStorage.setItem('wra_user', JSON.stringify(u));
    else localStorage.removeItem('wra_user');
  };

  const refreshUser = async (renewToken = false) => {
    const token = getStoredToken();
    if (!token) {
      persistUser(null);
      setLoading(false);
      return;
    }
    try {
      // Silently renew the signed JWT on app boot so mobile/web session never expires until explicit Logout
      if (renewToken) {
        const refreshed = await apiRequest('/auth/refresh', { method: 'POST' }).catch(() => null);
        if (refreshed?.accessToken) {
          setStoredToken(refreshed.accessToken);
        }
      }
      const me = await apiRequest('/users/me');
      persistUser({
        id: me.id,
        username: me.username,
        email: me.email,
        role: me.role,
        referralCode: me.referralCode,
        displayName: me.profile?.displayName ?? me.username,
        level: me.profile?.level ?? 1,
        currentStage: me.profile?.currentStage ?? 1,
        trophies: me.profile?.trophies ?? 0,
        xp: me.profile?.xp ?? 0,
        isPro: me.wallet?.isPro ?? true,
        coinBalance: me.wallet?.coinBalance ?? 0,
        gemBalance: me.wallet?.gemBalance ?? 50,
        playChances: me.wallet?.playChances ?? 5,
        mustChangePassword: !!me.mustChangePassword,
        totalMatches: me.profile?.totalMatches ?? 0,
        totalWins: me.profile?.totalWins ?? 0,
        bestStreak: me.profile?.bestStreak ?? 0,
      });
    } catch {
      // Never auto-logout on network/restart/transient errors — keep persistent session until user clicks Logout
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser(true);
  }, []);

  const loginSuccess = (token: string, u: AuthUser) => {
    setStoredToken(token);
    persistUser(u);
  };

  const logout = () => {
    setStoredToken(null);
    disconnectArenaSocket();
    persistUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginSuccess, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
