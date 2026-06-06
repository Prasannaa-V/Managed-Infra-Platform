"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getUser, clearAuth } from '../lib/auth-api';

interface HealthResponse {
  status: string;
  services: {
    postgres: string;
    redis: string;
    minio: string;
  };
}

export default function Navbar() {
  const router = useRouter();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [status, setStatus] = useState<'healthy' | 'degraded' | 'offline'>('healthy');
  const [showDropdown, setShowDropdown] = useState(false);
  const [user, setUser] = useState<{ id: string; email: string; username: string } | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);

  useEffect(() => {
    setUser(getUser());
  }, []);

  const checkHealth = async () => {
    try {
      const apiURL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const res = await fetch(`${apiURL}/health`, { cache: 'no-store' });
      if (!res.ok) {
        setStatus('degraded');
        try { const data = await res.json(); setHealth(data); } catch { setHealth(null); }
        return;
      }
      const data = await res.json();
      setHealth(data);
      setStatus('healthy');
    } catch {
      setStatus('offline');
      setHealth(null);
    }
  };

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  function handleLogout() {
    clearAuth();
    setUser(null);
    setShowUserMenu(false);
    router.push('/login');
  }

  const getStatusColor = () => status === 'healthy' ? '#10b981' : status === 'degraded' ? '#f59e0b' : '#f43f5e';
  const getStatusLabel = () => status === 'healthy' ? 'Systems Operational' : status === 'degraded' ? 'Degraded Services' : 'Control Plane Offline';
  const avatarInitials = user?.username?.slice(0, 2).toUpperCase() || '??';

  return (
    <header style={{
      background: 'rgba(6, 11, 19, 0.75)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      borderBottom: '1px solid rgba(148, 163, 184, 0.1)',
      position: 'sticky',
      top: 0,
      zIndex: 50,
      padding: '0 24px',
    }}>
      <div style={{
        maxWidth: 1160,
        margin: '0 auto',
        height: 64,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        {/* Left: Logo + Nav */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
          <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{
              background: 'linear-gradient(135deg, #38bdf8, #6366f1)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              fontWeight: 800, fontSize: 22, letterSpacing: '-0.02em',
            }}>MIP</span>
            <span style={{
              fontSize: 10, background: 'rgba(56, 189, 248, 0.12)', color: '#38bdf8',
              padding: '2px 6px', borderRadius: 4, fontWeight: 700, letterSpacing: '0.05em',
            }}>PLATFORM</span>
          </Link>
          {user && (
            <nav style={{ display: 'flex', gap: 20 }}>
              <Link href="/projects" style={{ color: '#cbd5e1', textDecoration: 'none', fontSize: 14, fontWeight: 500, transition: 'color 0.2s' }}
                onMouseEnter={(e) => (e.currentTarget.style.color = '#38bdf8')}
                onMouseLeave={(e) => (e.currentTarget.style.color = '#cbd5e1')}>
                Dashboard
              </Link>
            </nav>
          )}
        </div>

        {/* Right: Status + User */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Status pill */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              onMouseEnter={() => setShowDropdown(true)}
              style={{
                background: 'rgba(15, 23, 42, 0.45)', border: '1px solid rgba(148, 163, 184, 0.12)',
                borderRadius: 999, padding: '6px 14px', display: 'flex', alignItems: 'center',
                gap: 8, cursor: 'pointer', color: '#cbd5e1', fontSize: 13, fontWeight: 500, transition: 'all 0.2s ease',
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: getStatusColor(), boxShadow: `0 0 10px ${getStatusColor()}`, display: 'inline-block' }} />
              {getStatusLabel()}
              <span style={{ fontSize: 10, opacity: 0.6 }}>▼</span>
            </button>

            {showDropdown && (
              <div onMouseLeave={() => setShowDropdown(false)} style={{
                position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 240,
                background: 'rgba(10, 18, 30, 0.95)', backdropFilter: 'blur(16px)',
                border: '1px solid rgba(148, 163, 184, 0.15)', borderRadius: 14, padding: 16,
                boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)', display: 'grid', gap: 12, zIndex: 100,
              }}>
                <div style={{ fontWeight: 600, fontSize: 13, color: '#94a3b8', borderBottom: '1px solid rgba(148, 163, 184, 0.08)', paddingBottom: 6 }}>
                  Service Telemetry
                </div>
                {[
                  ['PostgreSQL', health?.services?.postgres || (status === 'offline' ? 'down' : 'loading')],
                  ['Redis Cache', health?.services?.redis || (status === 'offline' ? 'down' : 'loading')],
                  ['MinIO Bucket', health?.services?.minio || (status === 'offline' ? 'down' : 'loading')],
                ].map(([name, state]) => (
                  <div key={name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                    <span style={{ color: '#cbd5e1' }}>{name}</span>
                    <span style={{ fontWeight: 600, textTransform: 'capitalize', color: state === 'healthy' ? '#10b981' : (state === 'down' || state === 'unhealthy' ? '#f43f5e' : '#f59e0b') }}>
                      {state}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* User auth area */}
          {user ? (
            <div style={{ position: 'relative' }}>
              <button
                id="user-menu-btn"
                onClick={() => setShowUserMenu(!showUserMenu)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  background: 'rgba(15, 23, 42, 0.45)', border: '1px solid rgba(148, 163, 184, 0.12)',
                  borderRadius: 999, padding: '5px 12px 5px 5px', cursor: 'pointer',
                  color: '#cbd5e1', fontSize: 13, fontWeight: 500, transition: 'all 0.2s',
                }}
              >
                <div style={{
                  width: 28, height: 28, borderRadius: '50%',
                  background: 'linear-gradient(135deg, #38bdf8, #818cf8)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 700, color: '#0a0f1e',
                }}>
                  {avatarInitials}
                </div>
                {user.username}
              </button>

              {showUserMenu && (
                <div onMouseLeave={() => setShowUserMenu(false)} style={{
                  position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 200,
                  background: 'rgba(10, 18, 30, 0.95)', backdropFilter: 'blur(16px)',
                  border: '1px solid rgba(148, 163, 184, 0.15)', borderRadius: 12,
                  padding: 8, boxShadow: '0 20px 40px rgba(0,0,0,0.4)', zIndex: 100,
                }}>
                  <div style={{ padding: '8px 12px', borderBottom: '1px solid rgba(148,163,184,0.08)', marginBottom: 4 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9' }}>{user.username}</div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{user.email}</div>
                  </div>
                  <button
                    id="logout-btn"
                    onClick={handleLogout}
                    style={{
                      width: '100%', background: 'none', border: 'none', borderRadius: 8,
                      padding: '8px 12px', textAlign: 'left', color: '#f43f5e', fontSize: 13,
                      fontWeight: 500, cursor: 'pointer', transition: 'background 0.15s',
                      display: 'flex', alignItems: 'center', gap: 8,
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(244,63,94,0.08)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
                    </svg>
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <Link href="/login" style={{
                color: '#cbd5e1', textDecoration: 'none', fontSize: 13, fontWeight: 500,
                padding: '6px 14px', borderRadius: 999, border: '1px solid rgba(148,163,184,0.15)', transition: 'all 0.2s',
              }}>Sign in</Link>
              <Link href="/register" style={{
                background: 'linear-gradient(135deg, #38bdf8, #818cf8)', color: '#0a0f1e',
                textDecoration: 'none', fontSize: 13, fontWeight: 600,
                padding: '6px 14px', borderRadius: 999, transition: 'opacity 0.2s',
              }}>Get started</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
