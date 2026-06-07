/**
 * Photographer package CRUD.
 * One inline form does double duty for create + edit — `editing` holds either
 * 'new' (creating) or the package id (editing). Cancel resets both `editing`
 * and the form back to blank.
 */
import { useEffect, useState } from 'react';
import { packageAPI } from '../../services/api.js';
import { useAuthStore } from '../../store/authStore.js';
import Loading from '../Common/Loading.jsx';

const SERVICE_TYPES = ['portrait', 'event', 'family', 'wedding', 'corporate', 'product'];

// Empty form template — used for "New package" and after Cancel.
const empty = {
  name: '', description: '', price: '', duration: 60,
  serviceType: 'portrait', inclusions: '', imageUrl: '',
};

export default function ManagePackages() {
  const { user } = useAuthStore();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | <packageId>
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await packageAPI.list({ photographerId: user.id || user._id });
      setPackages(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load packages');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const startCreate = () => { setEditing('new'); setForm(empty); };

  // Edit mode hydrates the form from the package and stringifies inclusions
  // for the comma-separated text input.
  const startEdit = (pkg) => {
    setEditing(pkg._id);
    setForm({
      name: pkg.name,
      description: pkg.description || '',
      price: pkg.price,
      duration: pkg.duration,
      serviceType: pkg.serviceType,
      inclusions: (pkg.inclusions || []).join(', '),
      imageUrl: pkg.imageUrl || '',
    });
  };
  const cancel = () => { setEditing(null); setForm(empty); };

  // Same save handler for create and update — branch on `editing`.
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      // Normalise: coerce numerics, split inclusions back into an array.
      const payload = {
        ...form,
        price: Number(form.price),
        duration: Number(form.duration),
        inclusions: form.inclusions
          ? form.inclusions.split(',').map((s) => s.trim()).filter(Boolean)
          : [],
      };
      if (editing === 'new') await packageAPI.create(payload);
      else await packageAPI.update(editing, payload);
      cancel();
      await load();
    } catch (err) {
      setError(err.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!confirm('Delete this package?')) return;
    try {
      await packageAPI.remove(id);
      await load();
    } catch (err) {
      alert(err.response?.data?.error || 'Delete failed');
    }
  };

  if (loading) return <Loading label="Loading packages..." />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl mb-1">Packages</h1>
          <p className="text-neutral-500">Create and manage your photography offerings.</p>
        </div>
        {!editing && <button onClick={startCreate} className="btn-primary">+ New package</button>}
      </div>

      {error && <div className="bg-error-500/10 border border-error-500 text-error-600 p-3 rounded mb-4">{error}</div>}

      {/* Inline form — same component handles create + edit */}
      {editing && (
        <form onSubmit={save} className="card mb-6 space-y-3">
          <h2 className="text-xl mb-2">{editing === 'new' ? 'New package' : 'Edit package'}</h2>
          <input className="input" placeholder="Package name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <textarea className="input" rows={3} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <input className="input" type="number" min="0" placeholder="Price ($)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            <input className="input" type="number" min="15" step="15" placeholder="Duration (min)" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} required />
          </div>
          <select className="input" value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })}>
            {SERVICE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <input className="input" placeholder="Inclusions (comma-separated)" value={form.inclusions} onChange={(e) => setForm({ ...form, inclusions: e.target.value })} />
          <input className="input" placeholder="Image URL (optional)" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save'}</button>
            <button type="button" onClick={cancel} className="btn-ghost">Cancel</button>
          </div>
        </form>
      )}

      {packages.length === 0 ? (
        <p className="text-center text-neutral-500 py-10">No packages yet. Create your first one above.</p>
      ) : (
        <ul className="space-y-3">
          {packages.map((pkg) => (
            <li key={pkg._id} className="card flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-semibold">{pkg.name}</h3>
                  <span className="badge bg-primary-50 text-primary-700">{pkg.serviceType}</span>
                </div>
                {pkg.description && <p className="text-sm text-gray-600">{pkg.description}</p>}
                <p className="text-sm text-neutral-500 mt-1">${pkg.price} · {pkg.duration} min</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => startEdit(pkg)} className="btn-ghost text-sm">Edit</button>
                <button onClick={() => remove(pkg._id)} className="btn-danger text-sm">Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
