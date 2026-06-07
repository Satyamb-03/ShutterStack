/**
 * Client landing page — browse all packages.
 * Has search + service-type filter, offline fallback via IndexedDB, and
 * each card links to /booking/:packageId.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { packageAPI } from '../../services/api.js';
import { cacheAll, getCached } from '../../utils/db.js';
import Loading from '../Common/Loading.jsx';

const SERVICE_TYPES = ['all', 'portrait', 'event', 'family', 'wedding', 'corporate', 'product'];

export default function HomePage() {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [serviceType, setServiceType] = useState('all');
  const [offline, setOffline] = useState(false);

  // Try the network; fall back to whatever IndexedDB has cached.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data } = await packageAPI.list();
        if (cancelled) return;
        setPackages(data);
        setOffline(false);
        cacheAll('packages', data); // refresh the cache on every successful fetch
      } catch (err) {
        // Network failed — try the cache.
        const cached = await getCached('packages');
        if (cancelled) return;
        if (cached.length) {
          setPackages(cached);
          setOffline(true);
        } else {
          setError(err.response?.data?.error || 'Failed to load packages');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; }; // ignore the async resolve if we unmounted
  }, []);

  // Filtered view derived from state — recomputes only when inputs change.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((p) => {
      if (serviceType !== 'all' && p.serviceType !== serviceType) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.photographerId?.fullName || '').toLowerCase().includes(q)
      );
    });
  }, [packages, search, serviceType]);

  if (loading) return <Loading label="Loading packages..." />;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl mb-2">Discover photographers</h1>
        <p className="text-neutral-500">Browse packages and book your next session.</p>
        {offline && (
          <div className="mt-3 bg-warning-500/10 border border-warning-500 text-warning-600 p-2 rounded text-sm">
            You're offline — showing cached packages.
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <input
          type="search"
          className="input flex-1"
          placeholder="Search packages or photographers..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input sm:w-56" value={serviceType} onChange={(e) => setServiceType(e.target.value)}>
          {SERVICE_TYPES.map((t) => (
            <option key={t} value={t}>{t === 'all' ? 'All service types' : t.charAt(0).toUpperCase() + t.slice(1)}</option>
          ))}
        </select>
      </div>

      {error && (
        <div className="bg-error-500/10 border border-error-500 text-error-600 p-3 rounded mb-4">{error}</div>
      )}

      {filtered.length === 0 ? (
        <p className="text-center text-neutral-500 py-12">No packages found. Try a different filter.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((pkg) => <PackageCard key={pkg._id} pkg={pkg} />)}
        </div>
      )}
    </div>
  );
}

// Card UI — kept local since it's only used here.
function PackageCard({ pkg }) {
  const photographer = pkg.photographerId?.fullName || 'Photographer';
  return (
    <div className="card flex flex-col">
      <div className="h-40 -mx-6 -mt-6 mb-4 bg-gradient-to-br from-primary-500 to-primary-700 rounded-t-lg flex items-center justify-center text-white text-3xl font-heading">
        {pkg.name.charAt(0)}
      </div>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-semibold">{pkg.name}</h3>
        <span className="badge bg-primary-50 text-primary-700">{pkg.serviceType}</span>
      </div>
      <p className="text-sm text-neutral-500 mb-1">by {photographer}</p>
      {pkg.description && <p className="text-sm text-gray-600 mb-3 line-clamp-2">{pkg.description}</p>}

      <div className="mt-auto pt-3 flex items-center justify-between border-t border-gray-100">
        <div>
          <div className="text-2xl font-semibold text-primary-700">${pkg.price}</div>
          <div className="text-xs text-neutral-500">{pkg.duration} min session</div>
        </div>
        <Link to={`/booking/${pkg._id}`} className="btn-primary">Book Now</Link>
      </div>
    </div>
  );
}
