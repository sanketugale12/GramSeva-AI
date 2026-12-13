import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthToken } from '../services/api';
import type { AppLanguage, CitizenProfile, User, UserRole } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: CitizenProfile | null;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  adminClaimed: boolean;
  demoMode: boolean;
  loading: boolean;
  login: (email: string, password: string, portal?: 'citizen' | 'admin') => Promise<User>;
  verifyMobileOtp: (phone: string, otp: string, portal?: 'citizen' | 'admin') => Promise<User>;
  register: (payload: {
    full_name: string;
    email: string;
    phone: string;
    phone_verification_token: string;
    password: string;
    preferred_language: AppLanguage;
    village_name: string;
    ward_number: string;
    address: string;
  }) => Promise<User>;
  claimAdmin: (full_name: string, email: string, password: string) => Promise<User>;
  demoLogin: (role: UserRole) => Promise<User>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CitizenProfile | null>(null);
  const [language, setLanguage] = useState<AppLanguage>('mr');
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [demoMode, setDemoMode] = useState(true);
  const [loading, setLoading] = useState(true);

  const checkHealth = useCallback(async () => {
    try {
      const res = await api.get<{ adminClaimed?: boolean; demoMode?: boolean }>('/health');
      setAdminClaimed(Boolean(res.data.adminClaimed));
      setDemoMode(res.data.demoMode !== false);
    } catch {
      // Keep defaults
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const refreshMe = useCallback(async () => {
    const res = await api.get<{ user: User; profile: CitizenProfile | null }>('/auth/me');
    setUser(res.data.user);
    setProfile(res.data.profile);
  }, []);

  const login = async (email: string, password: string, portal?: 'citizen' | 'admin'): Promise<User> => {
    const res = await api.post<{ access_token: string; user: User }>('/auth/login', {
      email,
      password,
      ...(portal ? { portal } : {}),
    });
    setAuthToken(res.data.access_token);
    setUser(res.data.user);
    await refreshMe();
    return res.data.user;
  };

  const verifyMobileOtp = async (phone: string, otp: string, portal?: 'citizen' | 'admin'): Promise<User> => {
    const res = await api.post<{ access_token: string; user: User }>('/auth/mobile-otp/verify', {
      phone,
      otp,
      ...(portal ? { portal } : {}),
    });
    setAuthToken(res.data.access_token);
    setUser(res.data.user);
    await refreshMe();
    return res.data.user;
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    phone: string;
    phone_verification_token: string;
    password: string;
    preferred_language: AppLanguage;
    village_name: string;
    ward_number: string;
    address: string;
  }): Promise<User> => {
    const res = await api.post<{ access_token: string; user: User }>('/auth/register', payload);
    setAuthToken(res.data.access_token);
    setUser(res.data.user);
    setLanguage(payload.preferred_language);
    await refreshMe();
    return res.data.user;
  };

  const claimAdmin = async (full_name: string, email: string, password: string): Promise<User> => {
    const res = await api.post<{ access_token: string; user: User }>('/auth/claim-admin', {
      full_name,
      email,
      password,
    });
    setAuthToken(res.data.access_token);
    setUser(res.data.user);
    setAdminClaimed(true);
    await refreshMe();
    return res.data.user;
  };

  const demoLogin = async (role: UserRole): Promise<User> => {
    const res = await api.post<{ access_token: string; user: User }>('/auth/demo-session', { role });
    setAuthToken(res.data.access_token);
    setUser(res.data.user);
    await refreshMe();
    return res.data.user;
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        language,
        setLanguage,
        adminClaimed,
        demoMode,
        loading,
        login,
        verifyMobileOtp,
        register,
        claimAdmin,
        demoLogin,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
