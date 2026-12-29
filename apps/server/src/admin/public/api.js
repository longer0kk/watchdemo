// Watch Demo Control — API Client
// Использует относительный путь ./api, чтобы не зависеть от названия секретного маршрута

const API_BASE = './api';
const CSRF_HEADER = 'x-kf-control';

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    ...(options.headers || {}),
  };

  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    headers[CSRF_HEADER] = '1';
    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }
  }

  const res = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const contentType = res.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => null);
  } else {
    data = await res.text().catch(() => null);
  }

  if (!res.ok) {
    const errorMsg = (data && data.error) ? data.error : `Ошибка сервера (${res.status})`;
    const error = new Error(errorMsg);
    error.status = res.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  getMe: () => request('/me'),
  getOverview: () => request('/overview'),
  getLive: () => request('/live'),
  getHealth: () => request('/health'),
  getTimeline: (days = 30) => request(`/timeline?days=${days}`),
  getStats: () => request('/stats'),
  getActivity: (group = 'all') => request(`/activity?group=${encodeURIComponent(group)}`),

  getMedia: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.type) qs.set('type', params.type);
    if (params.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return request(`/media${q ? `?${q}` : ''}`);
  },
  refreshMedia: (payload) => request('/media/refresh', { method: 'POST', body: payload }),
  deleteMedia: (id) => request(`/media/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getUsers: () => request('/users'),
  getUserDetails: (id) => request(`/users/${encodeURIComponent(id)}`),
  banUser: (id, isBanned) => request(`/users/${encodeURIComponent(id)}/ban`, { method: 'POST', body: { isBanned } }),
  setRole: (id, role) => request(`/users/${encodeURIComponent(id)}/role`, { method: 'POST', body: { role } }),
  resetPassword: (id) => request(`/users/${encodeURIComponent(id)}/reset-password`, { method: 'POST' }),
  logoutUser: (id) => request(`/users/${encodeURIComponent(id)}/logout`, { method: 'POST' }),
  deleteUser: (id) => request(`/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getInvites: () => request('/invites'),
  createInvites: (payload) => request('/invites', { method: 'POST', body: payload }),
  deleteInvite: (code) => request(`/invites/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  setRegistration: (isEnabled) => request('/settings/registration', { method: 'POST', body: { isEnabled } }),

  clearCache: () => request('/system/clear-cache', { method: 'POST' }),
  logoutAll: () => request('/system/logout-all', { method: 'POST' }),
};

