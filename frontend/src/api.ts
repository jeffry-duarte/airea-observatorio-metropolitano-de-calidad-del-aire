const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (!configuredApiUrl || /^https?:\/\//i.test(path)) {
    return path;
  }
  return `${configuredApiUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(apiUrl(path), {
    credentials: 'include',
    ...init,
  });
}
