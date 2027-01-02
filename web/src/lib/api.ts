const isViteDevPort =
  typeof window !== 'undefined' &&
  ['5173', '5174', '5175'].includes(window.location.port);

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (typeof window !== 'undefined'
    ? isViteDevPort
      ? `${window.location.protocol}//${window.location.hostname}:3000`
      : window.location.origin
    : 'http://localhost:3000');

export const API_BASE =
  import.meta.env.VITE_API_URL || `${SOCKET_URL}/api/v1`;

export function getStoredToken(): string | null {
  return localStorage.getItem('wra_token');
}

export function setStoredToken(token: string | null) {
  if (token) localStorage.setItem('wra_token', token);
  else localStorage.removeItem('wra_token');
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data as T;
}
