/**
 * Photographer availability manager.
 * Add slots via start-time + duration; the backend stores both startTime and
 * endTime so the UI can display either form. Slots booked by a client show
 * as struck-through and can't be deleted until the booking is cancelled.
 */
import { useEffect, useMemo, useState } from 'react';
import { availabilityAPI } from '../../services/api.js';
import { useAuthStore } from '../../store/authStore.js';
import Loading from '../Common/Loading.jsx';

const fmtDate = (d) => d.toISOString().split('T')[0];
const fmtTime = (d) =>
  new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// Today as YYYY-MM-DD in local time — used as both default and min for the date input.
const todayDateInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function ManageAvailability() {
  const { user } = useAuthStore();
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [date, setDate] = useState(todayDateInput());
  const [time, setTime] = useState('10:00');
  const [duration, setDuration] = useState(60);
  const [adding, setAdding] = useState(false);

  // Pull the next 60 days of slots so the page shows future bookings too.
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const from = new Date();
      const to = new Date();
      to.setDate(to.getDate() + 60);
      const { data } = await availabilityAPI.list({
        photographerId: user.id || user._id,
        from: from.toISOString(),
        to: to.toISOString(),
      });
      setSlots(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load availability');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Combine local date+time inputs into a single ISO timestamp before POSTing.
  const add = async (e) => {
    e.preventDefault();
    setAdding(true);
    setError('');
    try {
      const startTime = new Date(`${date}T${time}:00`);
      if (Number.isNaN(startTime.getTime())) throw new Error('Invalid date/time');
      await availabilityAPI.create({ startTime: startTime.toISOString(), duration: Number(duration) });
      await load();
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to add slot');
    } finally {
      setAdding(false);
    }
  };

  const remove = async (id) => {
    if (!confirm('Delete this time slot?')) return;
    try {
      await availabilityAPI.remove(id);
      await load();
    } catch (err) {
      alert(err.response?.data?.error || 'Delete failed');
    }
  };

  // Group by local date so each day gets its own section.
  const grouped = useMemo(() => {
    const map = {};
    for (const s of slots) {
      const k = fmtDate(new Date(s.startTime));
      (map[k] ||= []).push(s);
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [slots]);

  if (loading) return <Loading label="Loading availability..." />;

  return (
    <div>
      <h1 className="text-3xl mb-1">Availability</h1>
      <p className="text-neutral-500 mb-6">Add open time slots for clients to book.</p>

      {error && <div className="bg-error-500/10 border border-error-500 text-error-600 p-3 rounded mb-4">{error}</div>}

      {/* Add-slot form: photographer enters start + duration; endTime is computed server-side */}
      <form onSubmit={add} className="card mb-6 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <label className="sm:col-span-1">
          <span className="text-xs text-neutral-500">Date</span>
          <input type="date" className="input mt-1" value={date} min={todayDateInput()} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="sm:col-span-1">
          <span className="text-xs text-neutral-500">Start time</span>
          <input type="time" className="input mt-1" value={time} onChange={(e) => setTime(e.target.value)} required />
        </label>
        <label className="sm:col-span-1">
          <span className="text-xs text-neutral-500">Duration (min)</span>
          <input type="number" min="15" step="15" className="input mt-1" value={duration} onChange={(e) => setDuration(e.target.value)} required />
        </label>
        <div className="sm:col-span-1 flex items-end">
          <button type="submit" disabled={adding} className="btn-primary w-full">{adding ? 'Adding...' : '+ Add slot'}</button>
        </div>
      </form>

      {grouped.length === 0 ? (
        <p className="text-center text-neutral-500 py-10">No availability set. Add a slot above.</p>
      ) : (
        <div className="space-y-4">
          {grouped.map(([day, daySlots]) => (
            <section key={day} className="card">
              <h3 className="text-lg mb-3">
                {new Date(day).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
              </h3>
              <div className="flex flex-wrap gap-2">
                {daySlots.map((s) => (
                  <div
                    key={s._id}
                    // Booked slots: greyed out + struck through, no delete button.
                    className={`flex items-center gap-2 px-3 py-1.5 rounded border text-sm ${
                      s.isAvailable
                        ? 'border-primary-500 text-primary-700 bg-primary-50'
                        : 'border-gray-300 text-neutral-500 bg-gray-50 line-through'
                    }`}
                  >
                    <span>{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</span>
                    {s.isAvailable && (
                      <button
                        onClick={() => remove(s._id)}
                        className="text-error-500 hover:text-error-600 ml-1"
                        aria-label="Delete slot"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
