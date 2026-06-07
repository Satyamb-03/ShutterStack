/**
 * Single axios client + thin per-resource API objects.
 *
 * Interceptors:
 *   - Request: attaches the JWT from localStorage as Bearer auth.
 *   - Response: on 401 (token missing/invalid/expired) clears local state and
 *     bounces to /login. Other errors propagate to the caller.
 */
import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      // Avoid a redirect loop if the 401 came from the login page itself.
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Resource clients — components import { authAPI, bookingAPI, … } and stay
// decoupled from URL shapes.

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (email, password) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

export const bookingAPI = {
  create: (payload) => api.post('/bookings', payload),
  list: (params) => api.get('/bookings', { params }),
  get: (id) => api.get(`/bookings/${id}`),
  update: (id, payload) => api.put(`/bookings/${id}`, payload),
  cancel: (id) => api.delete(`/bookings/${id}`),
  pending: () => api.get('/bookings/photographer/pending'),
  approve: (id) => api.post(`/bookings/${id}/approve`),
  reject: (id) => api.post(`/bookings/${id}/reject`),
};

export const packageAPI = {
  list: (params) => api.get('/packages', { params }),
  get: (id) => api.get(`/packages/${id}`),
  create: (data) => api.post('/packages', data),
  update: (id, data) => api.put(`/packages/${id}`, data),
  remove: (id) => api.delete(`/packages/${id}`),
};

export const availabilityAPI = {
  list: (params) => api.get('/availability', { params }),
  create: (data) => api.post('/availability', data),
  remove: (id) => api.delete(`/availability/${id}`),
};

export const notificationAPI = {
  subscribe: (subscription) => api.post('/notifications/subscribe', subscription),
  unsubscribe: () => api.post('/notifications/unsubscribe'),
  list: () => api.get('/notifications'),
  markRead: (id) => api.post(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
};

export default api;
