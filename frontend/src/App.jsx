/**
 * Top-level router.
 * Every authenticated route is wrapped in <PrivateRoute role="..."> so even a
 * direct URL hit goes through token + role checks. Logged-in users are sent
 * straight to their role's home page by RootRedirect.
 */
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Common/Layout.jsx';
import PrivateRoute from './components/Common/PrivateRoute.jsx';
import Login from './components/Auth/Login.jsx';
import Register from './components/Auth/Register.jsx';
import HomePage from './components/Client/HomePage.jsx';
import BookingCalendar from './components/Client/BookingCalendar.jsx';
import MyBookings from './components/Client/MyBookings.jsx';
import Dashboard from './components/Photographer/Dashboard.jsx';
import ManagePackages from './components/Photographer/ManagePackages.jsx';
import ManageAvailability from './components/Photographer/ManageAvailability.jsx';
import { useAuthStore } from './store/authStore.js';

// Routes the unknown / root path to the right place for the current user.
const RootRedirect = () => {
  const { token, user } = useAuthStore();
  if (!token) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={user?.role === 'photographer' ? '/photographer/dashboard' : '/home'}
      replace
    />
  );
};

// Small helper — avoids repeating <Layout>{...}</Layout> on every protected route.
const inLayout = (el) => <Layout>{el}</Layout>;

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public auth screens */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Client area */}
        <Route
          path="/home"
          element={<PrivateRoute role="client">{inLayout(<HomePage />)}</PrivateRoute>}
        />
        <Route
          path="/booking/:packageId"
          element={<PrivateRoute role="client">{inLayout(<BookingCalendar />)}</PrivateRoute>}
        />
        <Route
          path="/bookings"
          element={<PrivateRoute role="client">{inLayout(<MyBookings />)}</PrivateRoute>}
        />

        {/* Photographer area */}
        <Route
          path="/photographer/dashboard"
          element={<PrivateRoute role="photographer">{inLayout(<Dashboard />)}</PrivateRoute>}
        />
        <Route
          path="/photographer/packages"
          element={<PrivateRoute role="photographer">{inLayout(<ManagePackages />)}</PrivateRoute>}
        />
        <Route
          path="/photographer/availability"
          element={<PrivateRoute role="photographer">{inLayout(<ManageAvailability />)}</PrivateRoute>}
        />

        {/* / and unmatched paths fall through to role-aware redirect */}
        <Route path="/" element={<RootRedirect />} />
        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
