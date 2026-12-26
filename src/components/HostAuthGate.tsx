import { Eye, EyeOff, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';

interface HostAuthGateProps {
  token: string | null;
  onAuthenticated: (token: string, username: string) => void;
}

interface AuthStatusResponse {
  configured: boolean;
  source: 'env' | 'setup' | 'none';
  authenticated: boolean;
  username: string | null;
}

export function HostAuthGate({ token, onAuthenticated }: HostAuthGateProps) {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/host/auth/status', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) {
          throw new Error('Unable to reach host authentication service.');
        }
        const data = (await res.json()) as AuthStatusResponse;
        if (!active) return;
        setConfigured(Boolean(data.configured));
        if (data.authenticated && token && data.username) {
          onAuthenticated(token, data.username);
        }
      } catch {
        if (!active) return;
        setErrorMsg('Unable to check host sign-in status. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void checkStatus();
    return () => {
      active = false;
    };
  }, [token, onAuthenticated]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUsername = username.trim();
    if (cleanUsername.length < 2) {
      setErrorMsg('Please enter a valid username.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }
    if (!configured && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (!configured && password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = configured ? '/api/host/auth/login' : '/api/host/auth/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUsername, password }),
      });
      const data = (await res.json()) as { token?: string; username?: string; error?: string };
      if (!res.ok || !data.token || !data.username) {
        if (res.status === 409) {
          setConfigured(true);
        }
        setErrorMsg(data.error || 'Sign-in failed. Please check your credentials.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(data.token, data.username);
    } catch {
      setErrorMsg('Network error while signing in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-16 md:py-24 min-h-[70vh] flex items-center justify-center px-4 sm:px-6">
      <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8">
        <div className="w-11 h-11 rounded-full bg-[#EDF5F2] text-[#0F4C3A] flex items-center justify-center mb-5">
          <Lock className="w-5 h-5" strokeWidth={2} />
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111827]">
          {loading
            ? 'Host Console'
            : configured
            ? 'Host Sign In'
            : 'Set Up Host Account'}
        </h1>
        <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
          {loading
            ? 'Checking host access…'
            : configured
            ? 'Enter your host username and password to manage bookings and room availability.'
            : 'Create your host username and password once to lock the Host Reservations Console.'}
        </p>

        {!loading && (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <label className="block">
              <span className="block text-xs font-medium text-[#4B5563] mb-1.5">
                Username
              </span>
              <input
                type="text"
                name="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                required
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#4B5563] mb-1.5">
                Password
              </span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete={configured ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={configured ? 'Enter password' : 'Create password'}
                  required
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 h-[44px] w-[44px] flex items-center justify-center text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {!configured && (
              <label className="block">
                <span className="block text-xs font-medium text-[#4B5563] mb-1.5">
                  Confirm Password
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
                />
              </label>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B]"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] px-5 py-2.5 bg-[#0F4C3A] hover:bg-[#0B3A2C] active:scale-[0.98] disabled:bg-[#9CA3AF] text-white text-sm font-semibold rounded-xl transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting
                ? configured
                  ? 'Signing In…'
                  : 'Saving Host Account…'
                : configured
                ? 'Sign In to Host Console'
                : 'Save & Open Host Console'}
            </button>

            {!configured && (
              <p className="text-[11px] text-[#6B7280] leading-relaxed">
                For permanent deployments, also set <code className="font-mono">HOST_ADMIN_USERNAME</code> and{' '}
                <code className="font-mono">HOST_ADMIN_PASSWORD</code> in Settings → Secrets.
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
