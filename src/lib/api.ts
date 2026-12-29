import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Temporary staging fallback used only when EXPO_PUBLIC_API_URL is unset.
 * Production release builds must pass EXPO_PUBLIC_API_URL (e.g. https://v2.smartschools.cloud).
 */
const STAGING_FALLBACK_API_BASE_URL = 'https://smartschool.200.234.33.141.sslip.io';
const ENV_API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim();

const TEMP_STAGING_SUFFIXES = [
  '.sslip.io',
  '.nip.io',
  '.traefik.me',
  '.xip.io',
  '.localtest.me',
  '.local',
];
const TEMP_STAGING_EXACT = new Set([
  'sslip.io',
  'nip.io',
  'traefik.me',
  'xip.io',
  'localtest.me',
  'localhost',
]);
const IPV4_LITERAL_RE = /^(\d{1,3}\.){3}\d{1,3}$/;

export function isTemporaryStagingUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/\.$/, '');
    if (TEMP_STAGING_EXACT.has(host)) return true;
    if (TEMP_STAGING_SUFFIXES.some((suffix) => host.endsWith(suffix))) return true;
    if (IPV4_LITERAL_RE.test(host)) return true;
    if (host.startsWith('[') && host.endsWith(']')) return true;
    return false;
  } catch {
    return false;
  }
}

function isDevBuild(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

function parseAndValidateBaseUrl(trimmed: string): string {
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Please enter a valid server URL.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Server URL must not contain embedded credentials.');
  }

  if (parsed.protocol === 'http:' && !isDevBuild()) {
    throw new Error('HTTPS is required in production builds.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Server URL must use HTTPS.');
  }

  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
}

let envConfigError: string | null = null;

function resolveDefaultApiBaseUrl(): string {
  if (!ENV_API_BASE_URL) return STAGING_FALLBACK_API_BASE_URL;
  try {
    return parseAndValidateBaseUrl(ENV_API_BASE_URL.replace(/\/+$/, ''));
  } catch (err) {
    envConfigError =
      err instanceof Error
        ? `Invalid server URL configuration: ${err.message}`
        : 'Invalid server URL configuration.';
    return STAGING_FALLBACK_API_BASE_URL;
  }
}

export const DEFAULT_API_BASE_URL = resolveDefaultApiBaseUrl();

export function getApiConfigError(): string | null {
  return envConfigError;
}
const TOKEN_KEY = 'ss_auth_token';
const TOKEN_ORIGIN_KEY = 'ss_auth_token_origin';
const BASE_URL_KEY = 'ss_api_base_url';

let cachedBaseUrl = DEFAULT_API_BASE_URL;
let cachedToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_API_BASE_URL;
  return parseAndValidateBaseUrl(trimmed);
}

export async function loadApiConfig(): Promise<{ baseUrl: string; token: string | null }> {
  const [storedUrl, storedToken, storedTokenOrigin] = await Promise.all([
    AsyncStorage.getItem(BASE_URL_KEY).catch(() => null),
    SecureStore.getItemAsync(TOKEN_KEY).catch(() => null),
    SecureStore.getItemAsync(TOKEN_ORIGIN_KEY).catch(() => null),
  ]);
  if (storedUrl) {
    try {
      cachedBaseUrl = normalizeBaseUrl(storedUrl);
    } catch {
      cachedBaseUrl = DEFAULT_API_BASE_URL;
    }
  } else {
    cachedBaseUrl = DEFAULT_API_BASE_URL;
  }
  const expectedOrigin = new URL(cachedBaseUrl).origin;
  if (storedToken && storedTokenOrigin === expectedOrigin) {
    cachedToken = storedToken;
  } else {
    cachedToken = null;
    if (storedToken || storedTokenOrigin) {
      await Promise.all([
        SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined),
        SecureStore.deleteItemAsync(TOKEN_ORIGIN_KEY).catch(() => undefined),
      ]);
    }
  }
  return { baseUrl: cachedBaseUrl, token: cachedToken };
}

export function getApiBaseUrl(): string {
  return cachedBaseUrl;
}

export async function setApiBaseUrl(url: string): Promise<string> {
  const normalized = normalizeBaseUrl(url);
  const prevOrigin = new URL(cachedBaseUrl).origin;
  const nextOrigin = new URL(normalized).origin;
  if (prevOrigin !== nextOrigin) {
    // Do not swallow deletion errors: abort updating BASE_URL_KEY if old token cannot be removed.
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(TOKEN_ORIGIN_KEY);
    cachedToken = null;
  }
  await AsyncStorage.setItem(BASE_URL_KEY, normalized);
  cachedBaseUrl = normalized;
  return normalized;
}

export async function setAuthToken(token: string | null): Promise<void> {
  if (token) {
    const origin = new URL(cachedBaseUrl).origin;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    cachedToken = null;
    await SecureStore.setItemAsync(TOKEN_ORIGIN_KEY, origin);
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    cachedToken = token;
  } else {
    cachedToken = null;
    await Promise.all([
      SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined),
      SecureStore.deleteItemAsync(TOKEN_ORIGIN_KEY).catch(() => undefined),
    ]);
  }
}

export function getAuthToken(): string | null {
  return cachedToken;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  isFormData?: boolean;
  timeoutMs?: number;
  skipAuth?: boolean;
  baseUrlOverride?: string;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    isFormData = false,
    timeoutMs = 20000,
    skipAuth = false,
    baseUrlOverride,
    headers: extraHeaders,
  } = options;

  const baseUrl = baseUrlOverride ? normalizeBaseUrl(baseUrlOverride) : cachedBaseUrl;
  const hasAbsoluteScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path);
  const fullUrl = hasAbsoluteScheme
    ? (() => {
        const parsed = new URL(path);
        if (parsed.username || parsed.password) {
          throw new ApiError('Request URL must not contain embedded credentials.', 400);
        }
        if (parsed.protocol === 'http:' && !isDevBuild()) {
          throw new ApiError('HTTPS is required in production builds.', 400);
        }
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          throw new ApiError('Unsupported URL protocol.', 400);
        }
        return parsed.toString();
      })()
    : `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const headers: Record<string, string> = {
    ...(extraHeaders ?? {}),
    Accept: 'application/json',
  };

  const cachedOrigin = new URL(cachedBaseUrl).origin;
  const baseOrigin = new URL(baseUrl).origin;
  const fullOrigin = new URL(fullUrl).origin;
  const shouldAttachAuth =
    !skipAuth && Boolean(cachedToken) && fullOrigin === baseOrigin && fullOrigin === cachedOrigin;

  if (shouldAttachAuth && cachedToken) {
    headers.Authorization = `Bearer ${cachedToken}`;
  }

  let fetchBody: BodyInit | undefined;
  if (body !== undefined) {
    if (isFormData) {
      fetchBody = body as BodyInit;
    } else {
      headers['Content-Type'] = 'application/json';
      fetchBody = JSON.stringify(body);
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(fullUrl, {
      method,
      headers,
      body: fetchBody,
      signal: controller.signal,
    });

    const text = await res.text();
    let payload: Record<string, unknown> | null = null;
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      payload = null;
    }

    if (!res.ok) {
      if (res.status === 401 && shouldAttachAuth && onUnauthorized) {
        onUnauthorized();
      }
      const message =
        (payload && typeof payload.error === 'string' && payload.error) ||
        (payload && typeof payload.message === 'string' && payload.message) ||
        `Request failed (${res.status})`;
      throw new ApiError(message, res.status);
    }

    return (payload as T) ?? ({} as T);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('Request timed out. Please check your internet connection.', 408);
    }
    throw new ApiError(
      err instanceof Error ? err.message : 'Unable to reach SmartSchool server.',
      0
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function uploadHomeworkFile(params: {
  studentId: string;
  lessonId: string;
  uri: string;
  name: string;
  mimeType: string;
}): Promise<{ data: { id: string; originalName: string; url: string } }> {
  const form = new FormData();
  form.append('category', 'HOMEWORK');
  form.append('studentId', params.studentId);
  form.append('lessonId', params.lessonId);
  form.append('file', {
    uri: params.uri,
    name: params.name,
    type: params.mimeType,
  } as unknown as Blob);

  return apiRequest<{ data: { id: string; originalName: string; url: string } }>(
    '/api/v1/uploads',
    {
      method: 'POST',
      body: form,
      isFormData: true,
      timeoutMs: 45000,
    }
  );
}
