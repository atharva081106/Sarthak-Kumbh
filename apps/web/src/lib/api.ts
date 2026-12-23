export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export interface CachedResult<T> {
  data: T;
  fromCache: boolean;
}

export async function fetchWithOfflineFallback<T>(
  path: string,
  cacheKey: string,
  fallback: T,
): Promise<CachedResult<T>> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as T;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`sarthak_cache_${cacheKey}`, JSON.stringify(data));
      } catch {
        // Ignore storage quota errors
      }
    }
    return { data, fromCache: false };
  } catch {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`sarthak_cache_${cacheKey}`);
        if (raw) {
          return { data: JSON.parse(raw) as T, fromCache: true };
        }
      } catch {
        // Ignore corrupt cache
      }
    }
    return { data: fallback, fromCache: true };
  }
}

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('sarthak_access_token') : null;
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 401 && typeof window !== 'undefined') {
    const refreshToken = localStorage.getItem('sarthak_refresh_token');
    if (refreshToken) {
      const refRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (refRes.ok) {
        const tokens = await refRes.json();
        localStorage.setItem('sarthak_access_token', tokens.accessToken);
        localStorage.setItem('sarthak_refresh_token', tokens.refreshToken);
        headers.set('Authorization', `Bearer ${tokens.accessToken}`);
        res = await fetch(`${API_BASE}${path}`, { ...init, headers });
      }
    }
  }
  return res;
}
