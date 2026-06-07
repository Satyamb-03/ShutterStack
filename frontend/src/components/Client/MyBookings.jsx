/**
 * Client booking list.
 * Tabs filter by status. Cancel uses an optimistic refresh — call the API,
 * then refetch the list to keep state honest. Falls back to IndexedDB cache
 * when offline.
 */
import { useEffect, useMemo, useState } from 'react';
import { bookingAPI } from '../../services/api.js';
import { cacheAll, getCached } from '../../utils/db.js';
import Loading from '../Common/Loading.jsx';

const STATUS_TABS = ['all', 'pending', 'confirmed', 'completed', 'cancelled', 'rejected'];

const fmtDateTime = (d) =>
  new Date(d).toLocaleString([], {
    weekday: 'short', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [busyId, setBusyId] = useState(''); // disables row buttons while cancelling
  const [offline, setOffline] = useState(false);

  // Same network-then-cache pattern as HomePage.
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await bookingAPI.list();
      setBookings(data);
      setOffline(false);
      cacheAll('bookings', data);
    } catch (err) {
      const cached = await getCached('bookings');
      if (cached.length) {
        setBookings(cached);
        setOffline(true);
      } else {
        setError(err.response?.data?.error || 'Failed to load bookings');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(
    () => (tab === 'all' ? bookings : bookings.filter((b) => b.status === tab)),
    [bookings, tab]
  );

  const cancel = async (id) => {
    // Plain confirm() is enough for a cancel — modal would be over-engineering here.
    if (!confirm('Cancel this booking? This cannot be undone.')) return;
    setBusyId(id);
    try {
      await bookingAPI.cancel(id);
      await load(); // refetch for fresh status + freed slot
    } catch (err) {
      alert(err.response?.data?.error || 'Cancel failed');
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <Loading label="Loading bookings..." />;

  return (
    <div>
      <h1 className="text-3xl mb-1">My bookings</h1>
      <p className="text-neutral-500 mb-6">Manage your photography sessions.</p>

      {offline && (
        <div className="bg-warning-500/10 border border-warning-500 text-warning-600 p-2 rounded text-sm mb-4">
          You're offline — showing cached bookings.
        </div>
      )}
      {error && (
        <div className="bg-error-500/10 border border-error-500 text-error-600 p-3 rounded mb-4">{error}</div>
      )}

      <div className="flex flex-wrap gap-2 mb-5 border-b border-gray-200 pb-2">
        {STATUS_TABS.map((s) => (
          <button
            key={s}
            onClick={() => setTab(s)}
            className={`px-3 py-1.5 text-sm rounded-full ${
              tab === s ? 'bg-primary-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-neutral-500 py-12">No bookings to show.</p>
      ) : (
        <ul className="space-y-3">
          {filtered.map((b) => <BookingRow key={b._id} booking={b} onCancel={cancel} busy={busyId === b._id} />)}
        </ul>
      )}
    </div>
  );
}

// Each list row — keeps cancel logic + visual state isolated.
function BookingRow({ booking, onCancel, busy }) {
  const pkg = booking.packageId || {};
  const photog = booking.photographerId || {};
  // Cancel is only available before the booking has finished or been cancelled/rejected.
  const canCancel = !['cancelled', 'completed', 'rejected'].includes(booking.status);

  return (
    <li className="card flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <h3 className="text-lg font-semibold">{pkg.name || 'Package'}</h3>
          <span className={`badge-${booking.status}`}>{booking.status}</span>
        </div>
        <p className="text-sm text-neutral-500">with {photog.fullName || 'photographer'}</p>
        <p className="text-sm mt-1">{fmtDateTime(booking.bookingDate)}</p>
        {booking.notes && <p className="text-xs text-neutral-500 mt-1 italic">"{booking.notes}"</p>}
      </div>

      <div className="flex items-center gap-4">
        <div className="text-right">
          <div className="text-lg font-semibold text-primary-700">${booking.totalPrice}</div>
        </div>
        {canCancel && (
          <button onClick={() => onCancel(booking._id)} disabled={busy} className="btn-danger text-sm">
            {busy ? '...' : 'Cancel'}
          </button>
        )}
      </div>
    </li>
  );
}
