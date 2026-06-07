/**
 * Registration screen with live password-rule checklist + confirm-password.
 *
 * Client-side validation here is UX-only — the server enforces the same
 * rules in `authController.register`. The user is *guided* toward a valid
 * password via the green checklist; submission is blocked while any rule
 * is unmet or the passwords don't match.
 *
 * `confirmPassword` exists only in this component's state; it is stripped
 * before the payload reaches the API.
 */
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';

const initial = {
  email: '',
  password: '',
  confirmPassword: '',
  fullName: '',
  phone: '',
  role: 'client',
  bio: '',
  portfolioUrl: '',
};

// Mirror of the backend regex split into individual rules for UI feedback.
const passwordRules = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'Contains a letter',     test: (p) => /[A-Za-z]/.test(p) },
  { label: 'Contains a number',     test: (p) => /\d/.test(p) },
  { label: 'Contains a special character', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export default function Register() {
  const [form, setForm] = useState(initial);
  const [clientError, setClientError] = useState('');
  const { register, loading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    clearError();
    setClientError('');
  };

  // Re-evaluate rules on every password keystroke; memoised so React only
  // re-checks when the password itself changes.
  const ruleResults = useMemo(
    () => passwordRules.map((r) => ({ ...r, ok: r.test(form.password) })),
    [form.password]
  );
  const passwordValid = ruleResults.every((r) => r.ok);
  const passwordsMatch = form.password.length > 0 && form.password === form.confirmPassword;

  // Final pre-submit sanity check; complements the disabled submit button.
  const validate = () => {
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return 'Invalid email format';
    if (!passwordValid) return 'Password does not meet all requirements';
    if (!passwordsMatch) return 'Passwords do not match';
    if (!form.fullName.trim()) return 'Full name is required';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validate();
    if (err) { setClientError(err); return; }
    try {
      // Strip confirmPassword — server never sees it.
      const { confirmPassword, ...payload } = form;
      const user = await register(payload);
      navigate(user.role === 'photographer' ? '/photographer/dashboard' : '/home', {
        replace: true,
      });
    } catch {
      /* error stored in authStore */
    }
  };

  const isPhotog = form.role === 'photographer';

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-100 px-4 py-8">
      <div className="card w-full max-w-md">
        <h1 className="text-2xl mb-1">Create account</h1>
        <p className="text-neutral-500 mb-6">Join ShutterStack as a client or photographer</p>

        {(clientError || error) && (
          <div className="bg-error-500/10 border border-error-500 text-error-600 p-3 rounded mb-4 text-sm">
            {clientError || error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <input className="input" name="fullName" placeholder="Full name" value={form.fullName} onChange={onChange} required />
          <input className="input" type="email" name="email" placeholder="Email" value={form.email} onChange={onChange} required autoComplete="email" />
          <input className="input" name="phone" placeholder="Phone (optional)" value={form.phone} onChange={onChange} />

          {/* Password + live rule checklist */}
          <div>
            <input
              className="input"
              type="password"
              name="password"
              placeholder="Password"
              value={form.password}
              onChange={onChange}
              required
              autoComplete="new-password"
            />
            {form.password && (
              <ul className="mt-2 space-y-1 text-xs">
                {ruleResults.map((r) => (
                  <li key={r.label} className={r.ok ? 'text-success-600' : 'text-neutral-500'}>
                    <span aria-hidden className="inline-block w-4">{r.ok ? '✓' : '○'}</span>
                    {r.label}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Confirm password with live match indicator */}
          <div>
            <input
              className={`input ${
                form.confirmPassword && !passwordsMatch ? 'border-error-500' : ''
              }`}
              type="password"
              name="confirmPassword"
              placeholder="Confirm password"
              value={form.confirmPassword}
              onChange={onChange}
              required
              autoComplete="new-password"
            />
            {form.confirmPassword && !passwordsMatch && (
              <p className="mt-1 text-xs text-error-600">Passwords do not match</p>
            )}
            {form.confirmPassword && passwordsMatch && (
              <p className="mt-1 text-xs text-success-600">✓ Passwords match</p>
            )}
          </div>

          <select className="input" name="role" value={form.role} onChange={onChange}>
            <option value="client">I'm a client — booking sessions</option>
            <option value="photographer">I'm a photographer — offering services</option>
          </select>

          {/* Photographer-only profile fields */}
          {isPhotog && (
            <>
              <textarea className="input" name="bio" rows={3} placeholder="Short bio" value={form.bio} onChange={onChange} />
              <input className="input" name="portfolioUrl" placeholder="Portfolio URL" value={form.portfolioUrl} onChange={onChange} />
            </>
          )}

          <button
            type="submit"
            disabled={loading || !passwordValid || !passwordsMatch}
            className="btn-primary w-full"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-sm text-center text-neutral-500">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-500 font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
