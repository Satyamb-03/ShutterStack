/**
 * Top navigation bar.
 * Renders different links depending on whether the user is a client or a
 * photographer. Notification bell + push toggle sit on the right for any
 * authenticated user. Hidden entirely when logged out.
 */
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';
import NotificationBell from './NotificationBell.jsx';

export default function Navigation() {
  const { user, token, logout, isPhotographer } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // NavLink already provides `isActive`; just style accordingly.
  const linkClass = ({ isActive }) =>
    `px-3 py-2 rounded-md text-sm font-medium transition ${
      isActive ? 'bg-primary-700 text-white' : 'text-primary-700 hover:bg-primary-50'
    }`;

  return (
    <header className="bg-white shadow-sm sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link to="/" className="font-heading text-xl font-bold text-primary-700">
          ShutterStack
        </Link>

        {token && (
          <nav className="flex items-center gap-1">
            {isPhotographer() ? (
              <>
                <NavLink to="/photographer/dashboard" className={linkClass}>Dashboard</NavLink>
                <NavLink to="/photographer/packages" className={linkClass}>Packages</NavLink>
                <NavLink to="/photographer/availability" className={linkClass}>Availability</NavLink>
              </>
            ) : (
              <>
                <NavLink to="/home" className={linkClass}>Browse</NavLink>
                <NavLink to="/bookings" className={linkClass}>My Bookings</NavLink>
              </>
            )}
            <NotificationBell />
            <div className="hidden sm:flex items-center gap-2 ml-2 pl-4 border-l border-gray-200">
              <span className="text-sm text-neutral-500">{user?.fullName}</span>
              <button onClick={handleLogout} className="btn-ghost text-sm">Logout</button>
            </div>
            <button onClick={handleLogout} className="btn-ghost text-sm sm:hidden">Logout</button>
          </nav>
        )}
      </div>
    </header>
  );
}
