import { Check, Copy, Eye, EyeOff, KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';

interface HostCredentialsPanelProps {
  hostToken: string;
  currentUsername: string | null;
  onUsernameUpdated: (username: string) => void;
}

interface AuthStatusResponse {
  configured: boolean;
  source: 'supabase' | 'env' | 'setup' | 'none';
  supabaseConfigured?: boolean;
  tableName?: string;
  authenticated: boolean;
  username: string | null;
}

function getSourceLabel(source: AuthStatusResponse['source']): string {
  switch (source) {
    case 'supabase':
      return 'Supabase server (salted hash)';
    case 'env':
      return 'Server secret (Settings → Secrets)';
    case 'setup':
      return 'Temporary in-memory setup';
    case 'none':
    default:
      return 'Not configured';
  }
}

function buildSetupSql(tableName: string): string {
  const safeTable = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(tableName)
    ? tableName
    : 'host_credentials';

  return `create table if not exists public.${safeTable} (
  id text primary key default 'primary',
  username text not null,
  password_salt text not null,
  password_hash text not null,
  updated_at timestamptz not null default now()
);

alter table public.${safeTable} enable row level security;`;
}

export function HostCredentialsPanel({
  hostToken,
  currentUsername,
  onUsernameUpdated,
}: HostCredentialsPanelProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [username, setUsername] = useState(currentUsername || 'admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    if (currentUsername) {
      setUsername(currentUsername);
    }
  }, [currentUsername]);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch('/api/host/auth/status', {
          headers: { Authorization: `Bearer ${hostToken}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as AuthStatusResponse;
        if (!active) return;
        setStatus(data);
        if (data.username) {
          setUsername(data.username);
        }
      } catch {
        // Keep form usable even if status lookup fails
      } finally {
        if (active) setLoadingStatus(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, [hostToken]);

  const tableName = status?.tableName || 'host_credentials';
  const supabaseConfigured = Boolean(status?.supabaseConfigured);
  const setupSql = buildSetupSql(tableName);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(setupSql);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      setErrorMsg('Unable to copy automatically. Please select and copy the SQL snippet below.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedMsg(null);

    const trimmedUser = username.trim();
    if (trimmedUser.length < 2 || trimmedUser.length > 64) {
      setErrorMsg('Username must be between 2 and 64 characters.');
      return;
    }
    if (password.length < 6 || password.length > 128) {
      setErrorMsg('Password must be between 6 and 128 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('New password and confirm password do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/host/auth/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${hostToken}`,
        },
        body: JSON.stringify({ username: trimmedUser, password }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        username?: string;
        source?: 'supabase';
      };

      if (!res.ok) {
        setErrorMsg(payload.error || 'Unable to save host credentials to Supabase.');
        return;
      }

      const nextUsername = payload.username || trimmedUser;
      setUsername(nextUsername);
      setPassword('');
      setConfirmPassword('');
      setStatus((prev) => ({
        configured: true,
        source: payload.source || 'supabase',
        supabaseConfigured: true,
        tableName: prev?.tableName || 'host_credentials',
        authenticated: true,
        username: nextUsername,
      }));
      onUsernameUpdated(nextUsername);
      setSavedMsg(
        `Saved host username "${nextUsername}" and salted password hash to Supabase (${tableName}).`
      );
    } catch {
      setErrorMsg('Network error while contacting the server. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#F3F4F6]">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#111827] flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#0F4C3A] shrink-0" />
            <span>Host Sign-In Credentials</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#4B5563]">
            Save and update your Host username and password on your Supabase server. Only a salted cryptographic hash is stored—never your plaintext password.
          </p>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <p className="text-[11px] font-medium text-[#6B7280]">Active sign-in source</p>
          <p
            className={`mt-0.5 text-xs font-semibold ${
              status?.source === 'supabase' ? 'text-[#0F4C3A]' : 'text-[#374151]'
            }`}
          >
            {loadingStatus ? 'Checking…' : getSourceLabel(status?.source ?? 'none')}
          </p>
        </div>
      </div>

      {!loadingStatus && !supabaseConfigured && (
        <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs sm:text-sm text-[#92400E] space-y-1">
          <p className="font-medium">Supabase server connection is not configured yet.</p>
          <p>
            Add <span className="font-mono text-xs">SUPABASE_URL</span> and{' '}
            <span className="font-mono text-xs">SUPABASE_SERVICE_ROLE_KEY</span> in Settings → Secrets, then run the setup SQL below in your Supabase SQL Editor before saving here.
          </p>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B]"
        >
          {errorMsg}
        </div>
      )}

      {savedMsg && (
        <div className="p-3.5 rounded-xl bg-[#EDF5F2] border border-[#0F4C3A]/20 text-xs sm:text-sm text-[#0F4C3A]">
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block">
            <span className="block text-xs font-medium text-[#4B5563] mb-1">
              Host Username
            </span>
            <input
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              minLength={2}
              maxLength={64}
              required
              className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-[#4B5563] mb-1">
              New Password
            </span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                minLength={6}
                maxLength={128}
                required
                className="w-full min-h-[42px] pl-3 pr-10 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-[#4B5563] mb-1">
              Confirm Password
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              minLength={6}
              maxLength={128}
              required
              className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 min-h-[42px] text-xs font-medium bg-[#0F4C3A] hover:bg-[#0B3A2C] disabled:opacity-60 text-white rounded-lg cursor-pointer transition-colors"
          >
            {saving ? 'Saving to Supabase…' : 'Save Credentials to Supabase'}
          </button>
          <span className="text-xs text-[#6B7280]">
            Stored in table <span className="font-mono text-[#374151]">public.{tableName}</span>
          </span>
        </div>
      </form>

      <details className="group pt-1">
        <summary className="text-xs font-medium text-[#0F4C3A] cursor-pointer select-none">
          Supabase table setup SQL (run once in Supabase SQL Editor)
        </summary>
        <div className="mt-3 space-y-2.5">
          <p className="text-xs text-[#4B5563]">
            Row Level Security is enabled with no public policies, so only your server using{' '}
            <span className="font-mono text-[#111827]">SUPABASE_SERVICE_ROLE_KEY</span> can read or update Host sign-in credentials.
          </p>
          <div className="relative bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl p-4 overflow-x-auto">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium text-[#374151] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-lg transition-colors cursor-pointer sm:absolute sm:top-3 sm:right-3 mb-2 sm:mb-0"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0F4C3A]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy SQL</span>
                </>
              )}
            </button>
            <pre className="text-xs font-mono text-[#111827] leading-relaxed whitespace-pre">
              {setupSql}
            </pre>
          </div>
        </div>
      </details>
    </div>
  );
}
