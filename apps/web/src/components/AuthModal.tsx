'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { API_BASE } from '@/lib/api';

interface AuthUser {
  id: string;
  email: string;
  roles: string[];
}

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess: (user: AuthUser, accessToken: string) => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dpdpConsent, setDpdpConsent] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { email, password, fullName, dpdpConsentAccepted: dpdpConsent };

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          Array.isArray(body.message) ? body.message[0] : body.message || 'Authentication failed',
        );
      }

      const data = await res.json();
      localStorage.setItem('sarthak_access_token', data.accessToken);
      if (data.refreshToken) localStorage.setItem('sarthak_refresh_token', data.refreshToken);
      localStorage.setItem('sarthak_user', JSON.stringify(data.user));
      onSuccess(data.user, data.accessToken);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to server');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F0E0D]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#FFFDF8] border border-[rgba(15,14,13,0.14)] rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[rgba(15,14,13,0.10)] pb-3">
          <h2 id="auth-modal-title" className="font-editorial text-xl text-[#0F0E0D]">
            {mode === 'login' ? 'Sign in to Sarthak कुंभ' : 'Create pilgrim account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[#4A453E] hover:text-[#0F0E0D] hover:bg-[#F3EAD8]"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex gap-2 bg-[#F3EAD8] p-1 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 py-2 rounded-md transition-colors ${
              mode === 'login'
                ? 'bg-[#0F0E0D] text-[#FBF6EC] font-medium'
                : 'text-[#4A453E] hover:text-[#0F0E0D]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 py-2 rounded-md transition-colors ${
              mode === 'register'
                ? 'bg-[#0F0E0D] text-[#FBF6EC] font-medium'
                : 'text-[#4A453E] hover:text-[#0F0E0D]'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div className="space-y-1">
              <label className="block text-xs text-[#4A453E]">Full name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm text-[#0F0E0D]"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs text-[#4A453E]">Email address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="pilgrim@example.com"
              className="w-full px-3.5 py-2.5 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm text-[#0F0E0D]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs text-[#4A453E]">
              Password {mode === 'register' ? '(min 10 characters)' : ''}
            </label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 10 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••"
              className="w-full px-3.5 py-2.5 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm text-[#0F0E0D]"
            />
          </div>

          {mode === 'register' && (
            <label className="flex items-start gap-2 text-xs text-[#4A453E] pt-1">
              <input
                type="checkbox"
                checked={dpdpConsent}
                onChange={(e) => setDpdpConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I consent to storing my account and saved itineraries under the DPDP Act 2023.
              </span>
            </label>
          )}

          {error && <p className="text-xs text-[#E85D04] font-medium">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#E85D04] hover:bg-[#C84B00] text-white text-sm font-medium rounded-lg transition-colors"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
}
