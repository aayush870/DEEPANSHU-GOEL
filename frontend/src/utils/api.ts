const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

async function request(method: HttpMethod, path: string, token?: string | null, body?: any) {
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${BACKEND_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return res;
}

export const api = {
  get: (path: string, token?: string | null) => request('GET', path, token),
  post: (path: string, body: any, token?: string | null) => request('POST', path, token, body),
  put: (path: string, body: any, token?: string | null) => request('PUT', path, token, body),
  delete: (path: string, token?: string | null) => request('DELETE', path, token),
};

export function decodeJWT(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    return payload;
  } catch {
    return null;
  }
}
