/**
 * Login screen.
 * On success, navigates to the page the user was trying to reach (via
 * location.state.from set by PrivateRoute), or to the role's home page.
 */
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, loading, error, clearError } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname; // remembered by PrivateRoute

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const user = await login(email, password);
      // Prefer the originally requested page; fall back to role home.
      const dest =
        from && from !== '/login'
          ? from
          : user.role === 'photographer'
          ? '/photographer/dashboard'
          : '/home';
      navigate(dest, { replace: true });
    } catch {
      /* error is captured in the store and rendered below */
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-100 px-4">
      <div className="card w-full max-w-md">
        <h1 className="text-2xl mb-1">ShutterStack</h1>
        <p className="text-neutral-500 mb-6">Sign in to your account</p>

        {error && (
          <div className="bg-error-500/10 border border-error-500 text-error-600 p-3 rounded mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <input
            type="email"
            className="input"
            placeholder="Email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); clearError(); }}
            required
            autoComplete="email"
          />
          <input
            type="password"
            className="input"
            placeholder="Password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); clearError(); }}
            required
            autoComplete="current-password"
          />
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-sm text-center text-neutral-500">
          New to ShutterStack?{' '}
          <Link to="/register" className="text-primary-500 font-medium hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
