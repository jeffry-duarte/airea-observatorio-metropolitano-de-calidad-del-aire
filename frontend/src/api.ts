const configuredApiUrl = (
  import.meta.env.VITE_API_URL?.trim()
  || 'https://airea-observatorio-metropolitano-de.onrender.com'
).replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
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
