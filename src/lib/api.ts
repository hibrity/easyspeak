import type { ChatMessage, User } from './types';

const TOKEN_KEY = 'easyspeak-token';
const USER_KEY = 'easyspeak-user';

export interface Session {
  token: string;
  user: User;
}

export function getStoredSession(): Session | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser) {
    return null;
  }
  try {
    return { token, user: JSON.parse(rawUser) as User };
  } catch {
    clearSession();
    return null;
  }
}

export function saveSession(session: Session) {
  localStorage.setItem(TOKEN_KEY, session.token);
  localStorage.setItem(USER_KEY, JSON.stringify(session.user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  }
  return data as T;
}

export function register(displayName: string, username: string, password: string) {
  return request<Session>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ displayName, username, password }),
  });
}

export function login(username: string, password: string) {
  return request<Session>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function demoLogin() {
  return request<Session>('/api/auth/demo', { method: 'POST' });
}

export function fetchUsers(token: string) {
  return request<User[]>('/api/users', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function fetchMessages(token: string, peerId: string) {
  return request<ChatMessage[]>(`/api/messages/${peerId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}
