/**
 * Zustand store for authentication state.
 *
 * Persistence model:
 *   - Token + user JSON are mirrored in localStorage so a page reload doesn't
 *     log the user out.
 *   - The store is hydrated synchronously on first import from those same
 *     localStorage values, so the initial render already knows who's logged in.
 *
 * Helpers like isAuthenticated() / isPhotographer() exist so components stay
 * declarative ("am I allowed?") rather than touching the raw shape.
 */
import { create } from 'zustand';
import { authAPI } from '../services/api.js';

// Safe JSON.parse — returns null if the stored value is corrupt.
const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const persist = (token, user) => {
  if (token) localStorage.setItem('token', token);
  if (user) localStorage.setItem('user', JSON.stringify(user));
};

const clear = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

export const useAuthStore = create((set, get) => ({
  // Hydrated synchronously from localStorage so first render isn't blank.
  user: readUser(),
  token: localStorage.getItem('token') || null,
  loading: false,
  error: null,

  register: async (data) => {
    set({ loading: true, error: null });
    try {
      const { data: res } = await authAPI.register(data);
      persist(res.token, res.user);
      set({ user: res.user, token: res.token, loading: false });
      return res.user;
    } catch (err) {
      set({ error: err.response?.data?.error || 'Registration failed', loading: false });
      throw err;
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { data: res } = await authAPI.login(email, password);
      persist(res.token, res.user);
      set({ user: res.user, token: res.token, loading: false });
      return res.user;
    } catch (err) {
      set({ error: err.response?.data?.error || 'Login failed', loading: false });
      throw err;
    }
  },

  logout: () => {
    clear();
    set({ user: null, token: null, error: null });
  },

  // Lets callers dismiss the last error without triggering a render of stale messages.
  clearError: () => set({ error: null }),

  // Derived helpers — kept on the store so components don't reach into state shape.
  isAuthenticated: () => !!get().token,
  isPhotographer: () => get().user?.role === 'photographer',
  isClient: () => get().user?.role === 'client',
}));
