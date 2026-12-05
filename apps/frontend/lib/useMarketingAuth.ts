'use client';

import { useState, useEffect, useCallback } from 'react';
import { use180Identity } from './identity';
import { getAuthToken } from './api';

interface UseMarketingAuthOptions {
  redirectIfAuthenticated?: boolean;
}

/**
 * Shared authentication and theme state hook for public marketing pages.
 */
export function useMarketingAuth({ redirectIfAuthenticated = false }: UseMarketingAuthOptions = {}) {
  const { launch180Identity, isOpeningIdentity } = use180Identity();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isDark, setIsDark] = useState<boolean>(false);
  const [isDev, setIsDev] = useState<boolean>(false);
  const [isDevLoggingIn, setIsDevLoggingIn] = useState<boolean>(false);

  const handleLogin = useCallback(() => {
    launch180Identity({
      clientId: process.env.NEXT_PUBLIC_180_CLIENT_ID || '',
      authServerUrl: process.env.NEXT_PUBLIC_180_AUTH_URL || '',
      redirectUri:
        typeof window !== 'undefined'
          ? `${window.location.origin}/callback`
          : process.env.NEXT_PUBLIC_APP_URL
          ? `${process.env.NEXT_PUBLIC_APP_URL}/callback`
          : '/callback',
      onSuccess: async (res: any) => {
        let token = res?.authToken || res?.accessToken || res?.token;
        if (!token && res?.code) {
          try {
            const apiBase =
              (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '') ||
              (typeof window !== 'undefined' ? window.location.origin : '');
            const tokenRes = await fetch(`${apiBase}/oauth/exchange`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                code: res.code,
                client_id: process.env.NEXT_PUBLIC_180_CLIENT_ID || '',
                redirect_uri: window.location.origin + '/callback',
              }),
            });
            const data = await tokenRes.json();
            token = data?.access_token || data?.token;
            if (data?.user) res.user = data.user;
          } catch (_) {}
        }
        if (token) {
          localStorage.setItem('platform_auth_token', token);
          localStorage.setItem('token', token);
          const isProd = window.location.protocol === 'https:';
          document.cookie = `platform_auth_token=${token}; path=/; max-age=604800; SameSite=Lax${isProd ? '; Secure' : ''}`;
          if (res?.user) {
            localStorage.setItem('user', JSON.stringify(res.user));
          }
          window.location.href = '/traffic-director/links';
        }
      },
      onError: (err: any) => {
        console.error('180 Identity Sign-In Error:', err);
      },
    });
  }, [launch180Identity]);

  const handleDevLogin = useCallback(async () => {
    try {
      setIsDevLoggingIn(true);
      const apiBase =
        (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '') ||
        (typeof window !== 'undefined' ? window.location.origin : '');
      const res = await fetch(`${apiBase}/oauth/dev-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data?.success && data?.token) {
        localStorage.setItem('platform_auth_token', data.token);
        localStorage.setItem('token', data.token);
        const isProd = window.location.protocol === 'https:';
        const secureAttr = isProd ? '; Secure' : '';
        document.cookie = `platform_auth_token=${data.token}; path=/; max-age=604800; SameSite=Lax${secureAttr}`;
        if (data.user) {
          localStorage.setItem('user', JSON.stringify(data.user));
        }
        window.location.href = '/traffic-director/links';
      } else {
        alert(data?.error || 'Failed to authenticate dev user');
      }
    } catch (e: any) {
      alert(`Dev login error: ${e.message}`);
    } finally {
      setIsDevLoggingIn(false);
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (token) {
      setIsAuthenticated(true);
      if (redirectIfAuthenticated) {
        window.location.href = '/traffic-director/links';
        return;
      }
    } else {
      setIsAuthenticated(false);
    }

    if (typeof window !== 'undefined') {
      setIsDev(process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN === 'true');
      if (!token && window.location.search.includes('login=true')) {
        handleLogin();
      }
    }

    const applyTheme = (dark: boolean) => {
      setIsDark(dark);
      if (dark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };

    const storedTheme = localStorage.getItem('180_theme');
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    applyTheme(storedTheme ? storedTheme === 'dark' : mediaQuery.matches);

    const handleSystemChange = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem('180_theme')) {
        applyTheme(e.matches);
      }
    };
    mediaQuery.addEventListener('change', handleSystemChange);
    return () => mediaQuery.removeEventListener('change', handleSystemChange);
  }, [redirectIfAuthenticated, handleLogin]);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const nextDark = !prev;
      if (nextDark) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('180_theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('180_theme', 'light');
      }
      return nextDark;
    });
  }, []);

  return {
    isAuthenticated,
    isDark,
    toggleTheme,
    handleLogin,
    isOpeningIdentity,
    isDev,
    handleDevLogin,
    isDevLoggingIn,
  };
}
