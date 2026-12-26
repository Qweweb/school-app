import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  apiRequest,
  getApiBaseUrl,
  loadApiConfig,
  setApiBaseUrl,
  setAuthToken,
  setUnauthorizedHandler,
} from '../lib/api';
import { getStoredLocale, setStoredLocale, translate, type TranslationKey } from '../lib/i18n';
import type {
  AcademicYearSummary,
  AuthMeResponse,
  AuthUser,
  Locale,
  LoginResponse,
  SchoolSummary,
  UserRole,
} from '../types';

interface AuthContextValue {
  bootstrapping: boolean;
  user: AuthUser | null;
  school: SchoolSummary | null;
  academicYear: AcademicYearSummary | null;
  featureFlags: Record<string, boolean>;
  locale: Locale;
  serverUrl: string;
  t: (key: TranslationKey) => string;
  signIn: (email: string, password: string, customServerUrl?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  changeLocale: (next: Locale) => Promise<void>;
  updateServerUrl: (url: string) => Promise<string>;
  hasRole: (...roles: UserRole[]) => boolean;
  canCollectFees: boolean;
  canManageLibrary: boolean;
  canMarkAttendance: boolean;
  isModuleEnabled: (key: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [bootstrapping, setBootstrapping] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [school, setSchool] = useState<SchoolSummary | null>(null);
  const [academicYear, setAcademicYear] = useState<AcademicYearSummary | null>(null);
  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({});
  const [locale, setLocale] = useState<Locale>('en');
  const [serverUrl, setServerUrl] = useState<string>(getApiBaseUrl());

  const clearLocalSession = useCallback(async () => {
    setUser(null);
    setSchool(null);
    setAcademicYear(null);
    setFeatureFlags({});
    await setAuthToken(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearLocalSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearLocalSession]);

  const hydrateMe = useCallback(async () => {
    const me = await apiRequest<AuthMeResponse>('/api/v1/auth/me');
    setUser(me.user);
    setSchool(me.school);
    setAcademicYear(me.currentAcademicYear);
    setFeatureFlags(me.featureFlags ?? {});
    if (me.user.locale === 'gu' || me.user.locale === 'en') {
      setLocale(me.user.locale);
      await setStoredLocale(me.user.locale);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [{ baseUrl, token }, savedLocale] = await Promise.all([
          loadApiConfig(),
          getStoredLocale(),
        ]);
        if (!active) return;
        setServerUrl(baseUrl);
        setLocale(savedLocale);
        if (token) {
          try {
            await hydrateMe();
          } catch {
            await clearLocalSession();
          }
        }
      } finally {
        if (active) setBootstrapping(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrateMe, clearLocalSession]);

  const signIn = useCallback(
    async (email: string, password: string, customServerUrl?: string) => {
      const targetUrl = customServerUrl ? await setApiBaseUrl(customServerUrl) : getApiBaseUrl();
      setServerUrl(targetUrl);

      const res = await apiRequest<LoginResponse>('/api/v1/auth/login', {
        method: 'POST',
        body: { email: email.trim().toLowerCase(), password },
        skipAuth: true,
        baseUrlOverride: targetUrl,
      });

      await setAuthToken(res.token);
      setUser(res.user);
      setSchool(res.school);
      if (res.user.locale === 'gu' || res.user.locale === 'en') {
        setLocale(res.user.locale);
        await setStoredLocale(res.user.locale);
      }
      await hydrateMe().catch(() => undefined);
    },
    [hydrateMe]
  );

  const signOut = useCallback(async () => {
    try {
      await apiRequest('/api/v1/auth/logout', { method: 'POST', timeoutMs: 8000 });
    } catch {
      // Clear local session regardless of network state
    } finally {
      await clearLocalSession();
    }
  }, [clearLocalSession]);

  const refreshSession = useCallback(async () => {
    await hydrateMe();
  }, [hydrateMe]);

  const changeLocale = useCallback(async (next: Locale) => {
    setLocale(next);
    await setStoredLocale(next);
    try {
      await apiRequest('/api/v1/auth/locale', {
        method: 'PATCH',
        body: { locale: next },
      });
      setUser((prev) => (prev ? { ...prev, locale: next } : prev));
    } catch {
      // Local locale stays applied even if offline
    }
  }, []);

  const updateServerUrl = useCallback(async (url: string) => {
    const normalized = await setApiBaseUrl(url);
    setServerUrl(normalized);
    return normalized;
  }, []);

  const t = useCallback((key: TranslationKey) => translate(locale, key), [locale]);

  const hasRole = useCallback(
    (...roles: UserRole[]) => (user ? roles.includes(user.role) : false),
    [user]
  );

  const isModuleEnabled = useCallback(
    (key: string) => (featureFlags[key] === undefined ? true : featureFlags[key]),
    [featureFlags]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      bootstrapping,
      user,
      school,
      academicYear,
      featureFlags,
      locale,
      serverUrl,
      t,
      signIn,
      signOut,
      refreshSession,
      changeLocale,
      updateServerUrl,
      hasRole,
      canCollectFees: hasRole('SUPER_ADMIN', 'SCHOOL_ADMIN', 'ACCOUNTANT'),
      canManageLibrary: hasRole('SUPER_ADMIN', 'SCHOOL_ADMIN', 'LIBRARIAN'),
      canMarkAttendance: hasRole('SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'),
      isModuleEnabled,
    }),
    [
      bootstrapping,
      user,
      school,
      academicYear,
      featureFlags,
      locale,
      serverUrl,
      t,
      signIn,
      signOut,
      refreshSession,
      changeLocale,
      updateServerUrl,
      hasRole,
      isModuleEnabled,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
