// Lightweight, robust API client for Traffic Director
export const getApiBase = (): string => {
  const envUrl = process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_BASE;
  if (envUrl) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return '';
};

export const getAuthToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  const lsToken = 
    localStorage.getItem('platform_auth_token') ||
    localStorage.getItem('token') ||
    localStorage.getItem('auth_token') ||
    localStorage.getItem('accessToken');
  if (lsToken) {
    if (!localStorage.getItem('platform_auth_token')) {
      localStorage.setItem('platform_auth_token', lsToken);
    }
    return lsToken;
  }

  const match = document.cookie.match(/(?:^|;\s*)(?:platform_auth_token|token|auth_token)=([^;]+)/);
  if (match && match[1]) {
    const cookieToken = decodeURIComponent(match[1]);
    try { localStorage.setItem('platform_auth_token', cookieToken); } catch (e) {}
    return cookieToken;
  }

  return null;
};

export const clearAuthTokens = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('platform_auth_token');
  localStorage.removeItem('platform_refresh_token');
  localStorage.removeItem('token');
  localStorage.removeItem('auth_token');
  localStorage.removeItem('accessToken');
  const hostname = window.location.hostname;
  const isIpOrLocal = hostname === 'localhost' || hostname === '127.0.0.1' || /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname);
  const parts = hostname.split('.');
  const rootDomain = (!isIpOrLocal && parts.length >= 2) ? '.' + parts.slice(-2).join('.') : '';
  const domainAttr = rootDomain ? `; domain=${rootDomain}` : '';
  document.cookie = `platform_auth_token=; path=/; max-age=0${domainAttr};`;
  document.cookie = `platform_auth_token=; path=/; max-age=0;`;
  document.cookie = `token=; path=/; max-age=0${domainAttr};`;
  document.cookie = `token=; path=/; max-age=0;`;
  document.cookie = `auth_token=; path=/; max-age=0${domainAttr};`;
  document.cookie = `auth_token=; path=/; max-age=0;`;
};

const handleResponse = async (res: Response) => {
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      console.warn('[Traffic Director API] 401 Unauthorized encountered from:', res.url, data);
      const p = window.location.pathname;
      if (p.startsWith('/traffic-director') || p.startsWith('/forms') || p.startsWith('/website-builder') || p.startsWith('/advertising')) {
        clearAuthTokens();
        window.location.href = '/';
      }
    }
    const error: any = new Error(data?.error || data?.message || `Request failed with status ${res.status}`);
    error.status = res.status;
    error.data = data;
    error.response = { status: res.status, data };
    throw error;
  }
  return { data };
};

export const api = {
  defaults: {
    get baseURL(): string {
      return getApiBase();
    },
  },
  async get(endpoint: string, options: { params?: Record<string, any>; headers?: Record<string, string> } = {}) {
    const token = getAuthToken();
    let url = `${getApiBase()}${endpoint}`;

    if (options.params) {
      const searchParams = new URLSearchParams();
      Object.entries(options.params).forEach(([key, val]) => {
        if (val !== undefined && val !== null) {
          searchParams.append(key, String(val));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += (url.includes('?') ? '&' : '?') + queryString;
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };

    const res = await fetch(url, { method: 'GET', headers });
    return handleResponse(res);
  },

  async post(endpoint: string, body: any = {}, options: { headers?: Record<string, string> } = {}) {
    const token = getAuthToken();
    const url = `${getApiBase()}${endpoint}`;
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };
    if (isFormData) {
      delete headers['Content-Type'];
      delete headers['content-type'];
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: isFormData ? body : JSON.stringify(body),
    });
    return handleResponse(res);
  },

  async put(endpoint: string, body: any = {}, options: { headers?: Record<string, string> } = {}) {
    const token = getAuthToken();
    const url = `${getApiBase()}${endpoint}`;
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };
    if (isFormData) {
      delete headers['Content-Type'];
      delete headers['content-type'];
    }

    const res = await fetch(url, {
      method: 'PUT',
      headers,
      body: isFormData ? body : JSON.stringify(body),
    });
    return handleResponse(res);
  },

  async patch(endpoint: string, body: any = {}, options: { headers?: Record<string, string> } = {}) {
    const token = getAuthToken();
    const url = `${getApiBase()}${endpoint}`;
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };
    if (isFormData) {
      delete headers['Content-Type'];
      delete headers['content-type'];
    }

    const res = await fetch(url, {
      method: 'PATCH',
      headers,
      body: isFormData ? body : JSON.stringify(body),
    });
    return handleResponse(res);
  },

  async delete(endpoint: string, body?: any) {
    const token = getAuthToken();
    const url = `${getApiBase()}${endpoint}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const res = await fetch(url, {
      method: 'DELETE',
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return handleResponse(res);
  },
};

export default api;
