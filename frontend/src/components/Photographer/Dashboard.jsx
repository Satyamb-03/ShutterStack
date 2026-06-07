/**
 * Photographer dashboard.
 *
 * Top: four stat cards derived from the booking list (this-month bookings,
 * this-month revenue, pending count, all-time completion rate).
 *
 * Bottom: pending bookings list with inline Approve/Reject buttons. After
 * either action, the whole dashboard refetches so stats + pending list stay
 * in sync.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingAPI } from '../../services/api.js';
import Loading from '../Common/Loading.jsx';

const fmtDateTime = (d) =>
  new Date(d).toLocaleString([], {
    weekday: 'short', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

export default function Dashboard() {
  const [allBookings, setAllBookings] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  // Parallel fetches — both endpoints are independent.
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [all, pend] = await Promise.all([bookingAPI.list(), bookingAPI.pending()]);
      setAllBookings(all.data);
      setPending(pend.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Stats are pure derivations from state — no extra API calls needed.
  const stats = useMemo(() => {
    const now = new Date();
    const thisMonth = allBookings.filter(
      (b) => new Date(b.createdAt).getMonth() === now.getMonth() &&
             new Date(b.createdAt).getFullYear() === now.getFullYear()
    );
    const confirmed = thisMonth.filter((b) => b.status === 'confirmed' || b.status === 'completed');
    const revenue = confirmed.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
    const completionRate = allBookings.length
      ? Math.round((allBookings.filter((b) => b.status === 'completed').length / allBookings.length) * 100)
      : 0;
    return {
      totalThisMonth: thisMonth.length,
      revenue,
      pendingCount: pending.length,
      completionRate,
    };
  }, [allBookings, pending]);

  // Approve / reject share this handler — just swap the API method.
  const act = async (id, action) => {
    setBusyId(id);
    try {
      await (action === 'approve' ? bookingAPI.approve(id) : bookingAPI.reject(id));
      await load();
    } catch (err) {
      alert(err.response?.data?.error || `${action} failed`);
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <Loading label="Loading dashboard..." />;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between mb-6 gap-3">
        <div>
          <h1 className="text-3xl mb-1">Dashboard</h1>
          <p className="text-neutral-500">Track your bookings and earnings.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/photographer/packages" className="btn-ghost">Manage packages</Link>
          <Link to="/photographer/availability" className="btn-primary">Manage availability</Link>
        </div>
      </div>

      {error && <div className="bg-error-500/10 border border-error-500 text-error-600 p-3 rounded mb-4">{error}</div>}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Bookings (this month)" value={stats.totalThisMonth} accent="bg-primary-500" />
        <StatCard label="Revenue (this month)" value={`$${stats.revenue}`} accent="bg-success-500" />
        <StatCard label="Pending requests" value={stats.pendingCount} accent="bg-warning-500" />
        <StatCard label="Completion rate" value={`${stats.completionRate}%`} accent="bg-primary-700" />
      </div>

      {/* Pending bookings inbox */}
      <section className="card">
        <h2 className="text-xl mb-4">Pending requests</h2>
        {pending.length === 0 ? (
          <p className="text-neutral-500">No pending bookings — you're all caught up.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {pending.map((b) => (
              <li key={b._id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1">
                  <p className="font-medium">{b.clientId?.fullName || 'Client'} · {b.packageId?.name}</p>
                  <p className="text-sm text-neutral-500">{fmtDateTime(b.bookingDate)} · ${b.totalPrice}</p>
                  {b.notes && <p className="text-xs italic text-neutral-500 mt-1">"{b.notes}"</p>}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => act(b._id, 'approve')}
                    disabled={busyId === b._id}
                    className="btn-success text-sm"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => act(b._id, 'reject')}
                    disabled={busyId === b._id}
                    className="btn-danger text-sm"
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// Small presentational sub-component for the four metric tiles.
function StatCard({ label, value, accent }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`h-10 w-10 rounded-md ${accent}`} />
      <div>
        <div className="text-2xl font-semibold text-primary-700">{value}</div>
        <div className="text-xs text-neutral-500">{label}</div>
      </div>
    </div>
  );
}
