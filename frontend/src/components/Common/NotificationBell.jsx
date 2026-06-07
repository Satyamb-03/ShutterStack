/**
 * In-app notification bell.
 *
 * Polls GET /api/notifications every 15s (pauses when the tab is hidden)
 * and renders a bell icon with an unread-count badge. Clicking the bell
 * opens a dropdown of recent notifications; clicking an item marks it read.
 *
 * Source of truth is the notifications collection on the server, written
 * by notificationService.sendNotification() whenever a booking event fires.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { notificationAPI } from '../../services/api.js';

const POLL_INTERVAL_MS = 15_000;

// Cheap "5m ago" formatter — recomputed on every render but O(1).
const timeAgo = (iso) => {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
};

export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef(null);

  const load = useCallback(async () => {
    if (document.hidden) return;
    try {
      setLoading(true);
      const { data } = await notificationAPI.list();
      setItems(data);
    } catch {
      /* swallow — bell is a soft feature */
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch, poll on interval, refresh when the tab regains focus.
  useEffect(() => {
    load();
    const id = setInterval(load, POLL_INTERVAL_MS);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  // Click-outside-to-close — listener only attached while the dropdown is open.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const unreadCount = items.filter((n) => !n.isRead).length;

  // Optimistic local update — flip after the API confirms.
  const handleClickItem = async (n) => {
    if (n.isRead) return;
    try {
      await notificationAPI.markRead(n._id);
      setItems((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
    } catch { /* ignore */ }
  };

  const markAll = async () => {
    try {
      await notificationAPI.markAllRead();
      setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
    } catch { /* ignore */ }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost text-sm flex items-center gap-1 relative"
        title="Notifications"
        aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}`}
      >
        <span aria-hidden className="text-base">🔔</span>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-error-500 text-white text-[10px] font-semibold min-w-[18px] h-[18px] rounded-full flex items-center justify-center px-1">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 w-80 sm:w-96 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
            <h3 className="text-sm font-semibold">Notifications</h3>
            {unreadCount > 0 && (
              <button onClick={markAll} className="text-xs text-primary-500 hover:underline">
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <p className="text-center text-sm text-neutral-500 py-8">
                {loading ? 'Loading...' : 'No notifications yet'}
              </p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {items.map((n) => (
                  <li
                    key={n._id}
                    onClick={() => handleClickItem(n)}
                    className={`px-4 py-3 cursor-pointer hover:bg-gray-50 ${
                      n.isRead ? '' : 'bg-primary-50/50'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {!n.isRead && (
                        <span className="mt-1.5 h-2 w-2 rounded-full bg-primary-500 flex-shrink-0" aria-hidden />
                      )}
                      <div className={`flex-1 ${n.isRead ? 'pl-4' : ''}`}>
                        <p className={`text-sm ${n.isRead ? 'text-gray-700' : 'font-semibold text-primary-700'}`}>
                          {n.title}
                        </p>
                        <p className="text-xs text-gray-600 mt-0.5">{n.message}</p>
                        <p className="text-[10px] text-neutral-500 mt-1">{timeAgo(n.createdAt)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
