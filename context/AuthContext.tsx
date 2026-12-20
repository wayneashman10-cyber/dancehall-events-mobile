import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_AUTH_KEY = '@dancehallevents:auth_session_v1';
const WP_SITE_BASE = 'https://dancehallevents.com';
const AUTH_LOGIN_URL = `${WP_SITE_BASE}/wp-json/dhe/v1/auth/login`;
const AUTH_REGISTER_URL = `${WP_SITE_BASE}/wp-json/dhe/v1/auth/register`;
const AUTH_FORGOT_URL = `${WP_SITE_BASE}/wp-json/dhe/v1/auth/forgot-password`;
const WP_ME_URL = `${WP_SITE_BASE}/wp-json/wp/v2/users/me`;

export const WP_LOST_PASSWORD_URL = `${WP_SITE_BASE}/wp-login.php?action=lostpassword`;
export const WP_REGISTER_WEB_URL = `${WP_SITE_BASE}/wp-login.php?action=register`;

export interface AuthUser {
  id?: number;
  username: string;
  displayName: string;
  email?: string;
  token?: string;
  authMethod: 'dhe_login' | 'app_password';
}

export interface AuthActionResult {
  ok: boolean;
  message: string;
  routeUnavailable?: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  isHydrating: boolean;
  signIn: (login: string, password: string, preferAppPassword?: boolean) => Promise<AuthActionResult>;
  register: (username: string, email: string, password: string) => Promise<AuthActionResult>;
  requestPasswordReset: (login: string) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function encodeBase64(input: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  const bytes = unescape(encodeURIComponent(input));
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const c1 = bytes.charCodeAt(i);
    const c2 = bytes.charCodeAt(i + 1);
    const c3 = bytes.charCodeAt(i + 2);
    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (Number.isNaN(c2) ? 0 : c2 >> 4);
    const e3 = Number.isNaN(c2) ? 64 : ((c2 & 15) << 2) | (Number.isNaN(c3) ? 0 : c3 >> 6);
    const e4 = Number.isNaN(c3) ? 64 : c3 & 63;
    output += chars.charAt(e1) + chars.charAt(e2) + chars.charAt(e3) + chars.charAt(e4);
  }
  return output;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 15000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_AUTH_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        const parsed = JSON.parse(raw) as AuthUser;
        if (parsed && typeof parsed.username === 'string') {
          setUser(parsed);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsHydrating(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const persistUser = useCallback((next: AuthUser | null) => {
    setUser(next);
    if (next) {
      AsyncStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(next)).catch(() => {});
    } else {
      AsyncStorage.removeItem(STORAGE_AUTH_KEY).catch(() => {});
    }
  }, []);

  const signInWithAppPassword = useCallback(
    async (username: string, appPassword: string): Promise<AuthActionResult> => {
      try {
        const cleanPass = appPassword.trim();
        const basic = encodeBase64(`${username.trim()}:${cleanPass}`);
        const res = await fetchWithTimeout(WP_ME_URL, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Basic ${basic}`,
          },
        });

        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          const msg =
            typeof data.message === 'string' && data.message.trim()
              ? data.message.replace(/<[^>]*>/g, '').trim()
              : 'Invalid WordPress username or Application Password.';
          return { ok: false, message: msg };
        }

        const nextUser: AuthUser = {
          id: typeof data.id === 'number' ? data.id : undefined,
          username: typeof data.slug === 'string' && data.slug ? data.slug : username.trim(),
          displayName: typeof data.name === 'string' && data.name ? data.name : username.trim(),
          email: typeof data.email === 'string' ? data.email : undefined,
          token: basic,
          authMethod: 'app_password',
        };
        persistUser(nextUser);
        return { ok: true, message: `Signed in as ${nextUser.displayName}` };
      } catch {
        return {
          ok: false,
          message: 'Unable to reach DancehallEvents.com. Check your internet connection and try again.',
          routeUnavailable: true,
        };
      }
    },
    [persistUser]
  );

  const signIn = useCallback(
    async (
      login: string,
      password: string,
      preferAppPassword = false
    ): Promise<AuthActionResult> => {
      const trimmedLogin = login.trim();
      const trimmedPass = password.trim();
      if (!trimmedLogin || !trimmedPass) {
        return { ok: false, message: 'Please enter both your username/email and password.' };
      }

      if (preferAppPassword) {
        return signInWithAppPassword(trimmedLogin, trimmedPass);
      }

      try {
        const res = await fetchWithTimeout(AUTH_LOGIN_URL, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            username: trimmedLogin,
            login: trimmedLogin,
            password: trimmedPass,
          }),
        });

        // If custom /dhe/v1/auth/login route isn't installed yet, try WordPress Application Password fallback automatically
        if (res.status === 404) {
          const fallback = await signInWithAppPassword(trimmedLogin, trimmedPass);
          if (fallback.ok) return fallback;
          return {
            ok: false,
            message:
              'Standard login endpoint is unavailable right now. You can sign in using a WordPress Application Password instead.',
            routeUnavailable: true,
          };
        }

        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          const msg =
            typeof data.message === 'string' && data.message.trim()
              ? data.message.replace(/<[^>]*>/g, '').trim()
              : 'Incorrect username/email or password.';
          return { ok: false, message: msg };
        }

        const userObj = (data.user && typeof data.user === 'object'
          ? (data.user as Record<string, unknown>)
          : data) as Record<string, unknown>;

        const nextUser: AuthUser = {
          id: typeof userObj.id === 'number' ? userObj.id : undefined,
          username:
            (typeof userObj.username === 'string' && userObj.username) ||
            (typeof userObj.user_login === 'string' && userObj.user_login) ||
            trimmedLogin,
          displayName:
            (typeof userObj.displayName === 'string' && userObj.displayName) ||
            (typeof userObj.display_name === 'string' && userObj.display_name) ||
            (typeof userObj.name === 'string' && userObj.name) ||
            trimmedLogin,
          email:
            (typeof userObj.email === 'string' && userObj.email) ||
            (typeof userObj.user_email === 'string' && userObj.user_email) ||
            undefined,
          token: typeof data.token === 'string' ? data.token : undefined,
          authMethod: 'dhe_login',
        };
        persistUser(nextUser);
        return { ok: true, message: `Welcome back, ${nextUser.displayName}!` };
      } catch {
        return {
          ok: false,
          message: 'Could not reach DancehallEvents.com. Check your connection or try Application Password.',
          routeUnavailable: true,
        };
      }
    },
    [persistUser, signInWithAppPassword]
  );

  const register = useCallback(
    async (username: string, email: string, password: string): Promise<AuthActionResult> => {
      const u = username.trim();
      const e = email.trim();
      const p = password.trim();
      if (!u || !e || !p) {
        return { ok: false, message: 'Please enter username, email, and password.' };
      }

      try {
        const res = await fetchWithTimeout(AUTH_REGISTER_URL, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ username: u, email: e, password: p }),
        });

        if (res.status === 404) {
          return {
            ok: false,
            message: 'In-app registration is not enabled on the server yet. Register on DancehallEvents.com in your browser.',
            routeUnavailable: true,
          };
        }

        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          const msg =
            typeof data.message === 'string' && data.message.trim()
              ? data.message.replace(/<[^>]*>/g, '').trim()
              : 'Registration failed. Please check your details.';
          return { ok: false, message: msg };
        }

        const nextUser: AuthUser = {
          username: u,
          displayName: u,
          email: e,
          token: typeof data.token === 'string' ? data.token : undefined,
          authMethod: 'dhe_login',
        };
        persistUser(nextUser);
        return { ok: true, message: `Account created! Welcome, ${u}.` };
      } catch {
        return {
          ok: false,
          message: 'Unable to reach DancehallEvents.com. You can register directly in your browser.',
          routeUnavailable: true,
        };
      }
    },
    [persistUser]
  );

  const requestPasswordReset = useCallback(async (login: string): Promise<AuthActionResult> => {
    const trimmed = login.trim();
    if (!trimmed) {
      return { ok: false, message: 'Please enter your username or email address.' };
    }

    try {
      const res = await fetchWithTimeout(AUTH_FORGOT_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ login: trimmed }),
      });

      if (res.status === 404 || res.status >= 500) {
        return {
          ok: false,
          message: 'Password reset service is currently unreachable. Use the browser reset link below.',
          routeUnavailable: true,
        };
      }

      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const msg =
          typeof data.message === 'string' && data.message.trim()
            ? data.message.replace(/<[^>]*>/g, '').trim()
            : 'Could not send reset email. Please try the browser reset link below.';
        return { ok: false, message: msg, routeUnavailable: true };
      }

      return {
        ok: true,
        message: 'Check your email for a password reset link.',
      };
    } catch {
      return {
        ok: false,
        message: 'Could not reach DancehallEvents.com. Use the browser reset link below.',
        routeUnavailable: true,
      };
    }
  }, []);

  const signOut = useCallback(async () => {
    persistUser(null);
  }, [persistUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isHydrating,
      signIn,
      register,
      requestPasswordReset,
      signOut,
    }),
    [user, isHydrating, signIn, register, requestPasswordReset, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
