'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { AdminUserSafe } from '@/lib/types';

interface AdminAuthGateProps {
  needsSetup: boolean;
  pharmacyName: string;
  onAuthenticated: (user: AdminUserSafe) => void;
}

export default function AdminAuthGate({
  needsSetup,
  pharmacyName,
  onAuthenticated,
}: AdminAuthGateProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (needsSetup) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const payload = needsSetup ? { fullName, email, password } : { email, password };
      const res = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; user?: AdminUserSafe; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Authentication failed.');
      }
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex flex-col justify-center items-center px-6 py-12">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5C7068] hover:text-[#173B30] mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {pharmacyName}
        </Link>

        <div className="bg-white border border-[#E7EEE9] rounded-2xl p-8">
          <div className="w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#176B50] flex items-center justify-center mb-5">
            {needsSetup ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#173B30] mb-1.5">
            {needsSetup ? 'Set Up Pharmacy Admin' : 'Admin Sign In'}
          </h1>
          <p className="text-sm text-[#5C7068] mb-6 leading-relaxed">
            {needsSetup
              ? 'Create the owner account for this store. This one-time setup form locks permanently once claimed.'
              : `Sign in to manage medicine inventory, Excel imports, and store details for ${pharmacyName}.`}
          </p>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {needsSetup && (
              <div>
                <label htmlFor="admin-name" className="block text-sm font-medium text-[#173B30] mb-1.5">
                  Full Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Rajesh Kumar Verma"
                  className="w-full h-11 px-3.5 bg-white border border-[#E7EEE9] rounded-lg text-sm text-[#173B30] focus:outline-none focus:ring-2 focus:ring-[#176B50]/25 focus:border-[#176B50]"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="block text-sm font-medium text-[#173B30] mb-1.5">
                Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@pharmacy.in"
                className="w-full h-11 px-3.5 bg-white border border-[#E7EEE9] rounded-lg text-sm text-[#173B30] focus:outline-none focus:ring-2 focus:ring-[#176B50]/25 focus:border-[#176B50]"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium text-[#173B30] mb-1.5">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={needsSetup ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full h-11 px-3.5 bg-white border border-[#E7EEE9] rounded-lg text-sm text-[#173B30] focus:outline-none focus:ring-2 focus:ring-[#176B50]/25 focus:border-[#176B50]"
              />
            </div>

            {needsSetup && (
              <div>
                <label htmlFor="admin-confirm" className="block text-sm font-medium text-[#173B30] mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="admin-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-11 px-3.5 bg-white border border-[#E7EEE9] rounded-lg text-sm text-[#173B30] focus:outline-none focus:ring-2 focus:ring-[#176B50]/25 focus:border-[#176B50]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 mt-2 bg-[#176B50] text-white text-sm font-semibold rounded-lg hover:bg-[#135942] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? needsSetup
                  ? 'Creating Account...'
                  : 'Signing In...'
                : needsSetup
                  ? 'Create Owner Account'
                  : 'Sign In to Admin Panel'}
            </button>
          </form>

          <p className="text-xs text-[#71847C] mt-6 leading-relaxed">
            Sessions are stored using hashed tokens in HTTP-only cookies. Passwords are protected with scrypt hashing.
          </p>
        </div>
      </div>
    </div>
  );
}
