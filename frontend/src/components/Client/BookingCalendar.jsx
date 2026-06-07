/**
 * Booking flow — pick a date, pick a slot, confirm.
 *
 * Fetches the package + the next 30 days of available slots once on mount,
 * groups slots by date for the date picker, then renders only the chosen
 * day's slots in the time picker. The summary panel updates live.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { packageAPI, availabilityAPI, bookingAPI } from '../../services/api.js';
import Loading from '../Common/Loading.jsx';

const fmtDate = (d) => d.toISOString().split('T')[0];
const fmtTime = (d) =>
  d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function BookingCalendar() {
  const { packageId } = useParams();
  const navigate = useNavigate();

  const [pkg, setPkg] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Load package + available slots in one effect; both are needed before
  // the user can do anything.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data: pkgData } = await packageAPI.get(packageId);
        if (cancelled) return;
        setPkg(pkgData);

        const from = new Date();
        const to = new Date();
        to.setDate(to.getDate() + 30); // 30-day rolling window
        const { data: slotData } = await availabilityAPI.list({
          photographerId: pkgData.photographerId._id || pkgData.photographerId,
          availableOnly: true,
          from: from.toISOString(),
          to: to.toISOString(),
        });
        if (cancelled) return;
        setSlots(slotData);
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.error || 'Failed to load booking info');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [packageId]);

  // Group slots by their local date so the date picker can show only days
  // that actually have availability.
  const slotsByDate = useMemo(() => {
    const map = {};
    for (const s of slots) {
      const date = fmtDate(new Date(s.startTime));
      (map[date] ||= []).push(s);
    }
    return map;
  }, [slots]);

  const availableDates = useMemo(() => Object.keys(slotsByDate).sort(), [slotsByDate]);
  const slotsForSelectedDate = selectedDate ? slotsByDate[selectedDate] || [] : [];

  const handleConfirm = async () => {
    setError('');
    setSuccess('');
    if (!selectedSlotId) {
      setError('Please choose a time slot');
      return;
    }
    setSubmitting(true);
    try {
      await bookingAPI.create({ packageId, timeSlotId: selectedSlotId, notes });
      setSuccess('Booking request sent. The photographer will respond shortly.');
      // Small delay so the success message is visible before route change.
      setTimeout(() => navigate('/bookings'), 1200);
    } catch (err) {
      setError(err.response?.data?.error || 'Booking failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loading label="Loading booking..." />;
  if (!pkg) return <p className="text-error-500">Package not found.</p>;

  return (
    <div>
      <button onClick={() => navigate(-1)} className="btn-ghost mb-4">← Back</button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: package + date/time pickers */}
        <div className="lg:col-span-2 card">
          <h1 className="text-2xl mb-1">{pkg.name}</h1>
          <p className="text-neutral-500 mb-4">
            with {pkg.photographerId?.fullName || 'photographer'} · {pkg.duration} min · ${pkg.price}
          </p>
          {pkg.description && <p className="mb-6 text-gray-700">{pkg.description}</p>}

          <h2 className="text-lg mb-3">Choose a date</h2>
          {availableDates.length === 0 ? (
            <p className="text-neutral-500">No available slots in the next 30 days.</p>
          ) : (
            <div className="flex flex-wrap gap-2 mb-6">
              {availableDates.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => { setSelectedDate(d); setSelectedSlotId(''); }}
                  className={`px-3 py-2 rounded border text-sm ${
                    selectedDate === d
                      ? 'bg-primary-500 text-white border-primary-500'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-primary-500'
                  }`}
                >
                  {new Date(d).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                </button>
              ))}
            </div>
          )}

          {selectedDate && (
            <>
              <h2 className="text-lg mb-3">Pick a time</h2>
              <div className="flex flex-wrap gap-2 mb-6">
                {slotsForSelectedDate.map((s) => (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => setSelectedSlotId(s._id)}
                    className={`px-3 py-2 rounded border text-sm ${
                      selectedSlotId === s._id
                        ? 'bg-primary-500 text-white border-primary-500'
                        : 'bg-white text-gray-700 border-gray-300 hover:border-primary-500'
                    }`}
                  >
                    {fmtTime(new Date(s.startTime))} – {fmtTime(new Date(s.endTime))}
                  </button>
                ))}
              </div>
            </>
          )}

          <label className="block">
            <span className="text-sm text-gray-700">Notes (optional)</span>
            <textarea
              className="input mt-1"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything the photographer should know?"
            />
          </label>
        </div>

        {/* Right: live summary panel + confirm button */}
        <aside className="card h-fit">
          <h2 className="text-lg mb-3">Booking summary</h2>
          <dl className="text-sm space-y-2">
            <div className="flex justify-between"><dt className="text-neutral-500">Package</dt><dd>{pkg.name}</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-500">Duration</dt><dd>{pkg.duration} min</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-500">Date</dt><dd>{selectedDate || '—'}</dd></div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">Time</dt>
              <dd>
                {selectedSlotId
                  ? (() => {
                      const s = slotsForSelectedDate.find((s) => s._id === selectedSlotId);
                      return s ? `${fmtTime(new Date(s.startTime))} – ${fmtTime(new Date(s.endTime))}` : '—';
                    })()
                  : '—'}
              </dd>
            </div>
            <div className="flex justify-between pt-3 border-t border-gray-100 text-lg font-semibold">
              <dt>Total</dt><dd className="text-primary-700">${pkg.price}</dd>
            </div>
          </dl>

          {error && <div className="mt-3 bg-error-500/10 border border-error-500 text-error-600 p-2 rounded text-sm">{error}</div>}
          {success && <div className="mt-3 bg-success-500/10 border border-success-500 text-success-600 p-2 rounded text-sm">{success}</div>}

          <button
            onClick={handleConfirm}
            disabled={submitting || !selectedSlotId}
            className="btn-primary w-full mt-4"
          >
            {submitting ? 'Booking...' : 'Confirm booking'}
          </button>
        </aside>
      </div>
    </div>
  );
}
