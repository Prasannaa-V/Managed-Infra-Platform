'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { login } from '../../lib/auth-api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      router.push('/projects');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-mark">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="8" fill="url(#grad)" />
              <path d="M8 24V14l8-6 8 6v10h-5v-6h-6v6H8Z" fill="white" fillOpacity="0.9" />
              <defs>
                <linearGradient id="grad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#38bdf8" />
                  <stop offset="1" stopColor="#818cf8" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <span className="auth-logo-text">MIP</span>
        </div>

        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-subtitle">Sign in to your Managed Infra Platform account</p>

        {error && (
          <div className="auth-error" role="alert">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" id="login-form">
          <div className="auth-field">
            <label className="auth-label" htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              type="email"
              className="auth-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              autoFocus
            />
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              className="auth-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>

          <button
            id="login-submit"
            type="submit"
            className="auth-btn"
            disabled={loading}
          >
            {loading ? (
              <span className="auth-btn-loading">
                <span className="auth-spinner" />
                Signing in…
              </span>
            ) : (
              'Sign in'
            )}
          </button>
        </form>

        <p className="auth-switch">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="auth-link">Create one</Link>
        </p>
      </div>

      <style jsx>{`
        .auth-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 2rem 1rem;
        }
        .auth-card {
          background: var(--card-bg);
          border: 1px solid var(--card-border);
          border-radius: 1.25rem;
          padding: 2.5rem 2rem;
          width: 100%;
          max-width: 420px;
          backdrop-filter: blur(20px);
          box-shadow: 0 25px 50px -12px rgba(0,0,0,0.6), 0 0 0 1px rgba(56,189,248,0.08);
          animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .auth-logo {
          display: flex;
          align-items: center;
          gap: 0.625rem;
          margin-bottom: 2rem;
        }
        .auth-logo-mark { display: flex; }
        .auth-logo-text {
          font-size: 1.125rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          background: linear-gradient(135deg, #38bdf8, #818cf8);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .auth-title {
          font-size: 1.5rem;
          font-weight: 700;
          color: var(--text-primary);
          margin-bottom: 0.375rem;
        }
        .auth-subtitle {
          font-size: 0.875rem;
          color: var(--text-muted);
          margin-bottom: 1.75rem;
        }
        .auth-error {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          background: var(--color-error-bg);
          border: 1px solid var(--color-error-border);
          border-radius: 0.625rem;
          padding: 0.75rem 1rem;
          color: var(--color-error);
          font-size: 0.875rem;
          margin-bottom: 1.25rem;
        }
        .auth-form { display: flex; flex-direction: column; gap: 1rem; }
        .auth-field { display: flex; flex-direction: column; gap: 0.375rem; }
        .auth-label {
          font-size: 0.8125rem;
          font-weight: 500;
          color: var(--text-light);
        }
        .auth-input {
          background: rgba(15, 27, 48, 0.7);
          border: 1px solid var(--card-border);
          border-radius: 0.625rem;
          padding: 0.6875rem 0.875rem;
          color: var(--text-primary);
          font-size: 0.9375rem;
          font-family: var(--font-sans);
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
          width: 100%;
        }
        .auth-input::placeholder { color: var(--text-muted); }
        .auth-input:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.15);
        }
        .auth-btn {
          margin-top: 0.5rem;
          background: linear-gradient(135deg, #38bdf8, #818cf8);
          border: none;
          border-radius: 0.625rem;
          padding: 0.75rem 1rem;
          color: #0a0f1e;
          font-size: 0.9375rem;
          font-weight: 600;
          font-family: var(--font-sans);
          cursor: pointer;
          transition: opacity 0.2s, transform 0.15s;
          width: 100%;
        }
        .auth-btn:hover:not(:disabled) { opacity: 0.9; transform: translateY(-1px); }
        .auth-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .auth-btn-loading { display: flex; align-items: center; justify-content: center; gap: 0.5rem; }
        .auth-spinner {
          width: 16px; height: 16px;
          border: 2px solid rgba(10,15,30,0.3);
          border-top-color: #0a0f1e;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
          display: inline-block;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .auth-switch {
          text-align: center;
          font-size: 0.875rem;
          color: var(--text-muted);
          margin-top: 1.5rem;
        }
        .auth-link {
          color: var(--color-primary);
          text-decoration: none;
          font-weight: 500;
          transition: opacity 0.2s;
        }
        .auth-link:hover { opacity: 0.8; }
      `}</style>
    </div>
  );
}
