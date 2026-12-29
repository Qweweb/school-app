import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ApiError,
  apiRequest,
  getApiBaseUrl,
  loadApiConfig,
  normalizeBaseUrl,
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

/**
 * Subset of backend RBAC permissions mirrored verbatim from smartschool-v2/src/lib/rbac.ts.
 */
export type AppPermission =
  | 'students:read'
  | 'staff:read'
  | 'attendance:read'
  | 'attendance:write'
  | 'exams:read'
  | 'fees:read'
  | 'fees:collect'
  | 'library:read'
  | 'library:manage'
  | 'transport:read'
  | 'hostel:read';

const ROLE_PERMISSION_MAP: Record<UserRole, ReadonlySet<AppPermission>> = {
  SUPER_ADMIN: new Set<AppPermission>([
    'students:read',
    'staff:read',
    'attendance:read',
    'attendance:write',
    'exams:read',
    'fees:read',
    'fees:collect',
    'library:read',
    'library:manage',
    'transport:read',
    'hostel:read',
  ]),
  SCHOOL_ADMIN: new Set<AppPermission>([
    'students:read',
    'staff:read',
    'attendance:read',
    'attendance:write',
    'exams:read',
    'fees:read',
    'fees:collect',
    'library:read',
    'library:manage',
    'transport:read',
    'hostel:read',
  ]),
  ACCOUNTANT: new Set<AppPermission>([
    'staff:read',
    'fees:read',
    'fees:collect',
    'transport:read',
    'hostel:read',
  ]),
  TEACHER: new Set<AppPermission>([
    'students:read',
    'attendance:read',
    'attendance:write',
    'exams:read',
    'library:read',
  ]),
  LIBRARIAN: new Set<AppPermission>(['library:read', 'library:manage']),
  RECEPTIONIST: new Set<AppPermission>([
    'students:read',
    'attendance:read',
    'transport:read',
    'hostel:read',
  ]),
  PARENT: new Set<AppPermission>([
    'students:read',
    'attendance:read',
    'exams:read',
    'fees:read',
    'library:read',
    'transport:read',
    'hostel:read',
  ]),
  STUDENT: new Set<AppPermission>([
    'students:read',
    'attendance:read',
    'exams:read',
    'library:read',
    'transport:read',
    'hostel:read',
  ]),
};

function isSessionInvalidError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.status === 401) return true;
  if (err.status === 403 && /suspend|disabl|deactivat|inactive/i.test(err.message)) {
    return true;
  }
  return false;
}

interface AuthContextValue {
  bootstrapping: boolean;
  user: AuthUser | null;
  school: SchoolSummary | null;
  academicYear: AcademicYearSummary | null;
  featureFlags: Record<string, boolean>;
  locale: Locale;
  serverUrl: string;
  sessionError: string | null;
  hasStoredToken: boolean;
  t: (key: TranslationKey) => string;
  signIn: (email: string, password: string, customServerUrl?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  clearSessionError: () => void;
  changeLocale: (next: Locale) => Promise<void>;
  updateServerUrl: (url: string) => Promise<string>;
  hasRole: (...roles: UserRole[]) => boolean;
  hasPermission: (permission: AppPermission) => boolean;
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
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [hasStoredToken, setHasStoredToken] = useState<boolean>(false);

  const clearLocalSession = useCallback(async () => {
    setUser(null);
    setSchool(null);
    setAcademicYear(null);
    setFeatureFlags({});
    setSessionError(null);
    setHasStoredToken(false);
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
    setSessionError(null);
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
        setHasStoredToken(Boolean(token));
        if (token) {
          try {
            await hydrateMe();
          } catch (err) {
            if (!active) return;
            if (isSessionInvalidError(err)) {
              await clearLocalSession();
            } else {
              setSessionError(
                err instanceof Error
                  ? `Unable to restore session: ${err.message}`
                  : 'Unable to reach server to restore your session.'
              );
            }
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
      setSessionError(null);
      const candidateUrl = customServerUrl ? normalizeBaseUrl(customServerUrl) : getApiBaseUrl();

      const res = await apiRequest<LoginResponse>('/api/v1/auth/login', {
        method: 'POST',
        body: { email: email.trim().toLowerCase(), password },
        skipAuth: true,
        baseUrlOverride: candidateUrl,
      });

      const committedUrl = customServerUrl ? await setApiBaseUrl(candidateUrl) : candidateUrl;
      setServerUrl(committedUrl);
      await setAuthToken(res.token);
      setHasStoredToken(true);
      setUser(res.user);
      setSchool(res.school);
      if (res.user.locale === 'gu' || res.user.locale === 'en') {
        setLocale(res.user.locale);
        await setStoredLocale(res.user.locale);
      }
      try {
        await hydrateMe();
      } catch (err) {
        if (isSessionInvalidError(err)) {
          await clearLocalSession();
          throw err;
        }
        setSessionError(
          err instanceof Error
            ? `Signed in, but could not load school settings: ${err.message}`
            : 'Signed in, but could not load school settings.'
        );
      }
    },
    [hydrateMe, clearLocalSession]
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
    try {
      await hydrateMe();
    } catch (err) {
      if (isSessionInvalidError(err)) {
        await clearLocalSession();
        return;
      }
      setSessionError(
        err instanceof Error
          ? `Unable to refresh session: ${err.message}`
          : 'Unable to reach server.'
      );
    }
  }, [hydrateMe, clearLocalSession]);

  const clearSessionError = useCallback(() => setSessionError(null), []);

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

  const hasPermission = useCallback(
    (permission: AppPermission) =>
      user ? ROLE_PERMISSION_MAP[user.role]?.has(permission) ?? false : false,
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
      sessionError,
      hasStoredToken,
      t,
      signIn,
      signOut,
      refreshSession,
      clearSessionError,
      changeLocale,
      updateServerUrl,
      hasRole,
      hasPermission,
      canCollectFees: hasPermission('fees:collect'),
      canManageLibrary: hasPermission('library:manage'),
      canMarkAttendance: hasPermission('attendance:write'),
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
      sessionError,
      hasStoredToken,
      t,
      signIn,
      signOut,
      refreshSession,
      clearSessionError,
      changeLocale,
      updateServerUrl,
      hasRole,
      hasPermission,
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
