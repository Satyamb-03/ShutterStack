/**
 * Route guard.
 * If no token → bounce to /login (remembering where we came from).
 * If a role mismatch → send the user to their own home instead of leaking
 * "Access denied" UX. Lets the wrong-role user keep moving instead of getting stuck.
 */
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';

export default function PrivateRoute({ children, role }) {
  const location = useLocation();
  const { token, user } = useAuthStore();

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (role && user?.role !== role) {
    const fallback = user?.role === 'photographer' ? '/photographer/dashboard' : '/home';
    return <Navigate to={fallback} replace />;
  }
  return children;
}
