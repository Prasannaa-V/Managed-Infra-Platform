"use client";
import React from 'react';
import Link from 'next/link';

export default function Home() {
  return (
    <main className="animate-fade-in" style={{ maxWidth: 1160, margin: '0 auto', padding: '56px 24px 72px' }}>
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 24,
          alignItems: 'stretch',
          marginBottom: 32,
        }}
      >
        {/* Hero Banner Panel */}
        <div
          className="glass-card"
          style={{
            padding: 40,
            background: 'linear-gradient(135deg, rgba(10, 18, 30, 0.85), rgba(6, 11, 19, 0.65))',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gridColumn: 'span 2',
          }}
        >
          <div style={{ color: 'var(--color-primary)', fontSize: 13, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700 }}>
            Managed Infra Platform
          </div>
          <h1 style={{ margin: '14px 0 16px', fontSize: 'clamp(2.4rem, 6vw, 4.4rem)', fontWeight: 900, lineHeight: 1.05, letterSpacing: '-0.03em', color: '#fff' }}>
            Push-to-Deploy, <br />
            Fully Instrumented.
          </h1>
          <p style={{ maxWidth: 640, color: 'var(--text-light)', fontSize: 17, lineHeight: 1.7, margin: '0 0 32px' }}>
            Spin up dynamic Node runtime containers and static CDNs instantly. Manage environment secrets, verify TLS certs, and monitor live streaming logs from one unified control plane.
          </p>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <Link
              href="/projects"
              className="glow-button"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '14px 28px',
                borderRadius: 999,
                fontSize: 16,
                textDecoration: 'none',
              }}
            >
              Open Dashboard →
            </Link>
            <a
              href="#features"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '14px 24px',
                borderRadius: 999,
                border: '1px solid rgba(148, 163, 184, 0.15)',
                color: '#f1f5f9',
                textDecoration: 'none',
                background: 'rgba(15, 23, 42, 0.35)',
                fontSize: 15,
                fontWeight: 600,
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'rgba(148, 163, 184, 0.3)';
                e.currentTarget.style.background = 'rgba(15, 23, 42, 0.6)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'rgba(148, 163, 184, 0.15)';
                e.currentTarget.style.background = 'rgba(15, 23, 42, 0.35)';
              }}
            >
              See Architecture
            </a>
          </div>
        </div>

        {/* Dynamic Sidebar Panel */}
        <aside
          className="glass-card"
          style={{
            padding: 28,
            background: 'rgba(6, 13, 24, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 16,
          }}
        >
          {[
            ['Git Push Triggers', 'Automatic builds with git webhooks, delivery signature validation, and event idempotency deduplication.'],
            ['Live Event Stream', 'SSE-powered streaming build logs piping directly from builder containers to the console.'],
            ['Hostname Routing', 'Requests terminate dynamically via Caddy auto-TLS (on-demand Let\'s Encrypt certificates).'],
          ].map(([title, desc]) => (
            <div key={title} style={{ padding: '12px 0', borderBottom: '1px solid rgba(148, 163, 184, 0.06)' }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#fff', marginBottom: 4 }}>{title}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.5 }}>{desc}</div>
            </div>
          ))}
        </aside>
      </section>

      {/* Features Detail Row */}
      <section id="features" style={{ marginTop: 48 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: '#fff', marginBottom: 20, letterSpacing: '-0.02em', textAlign: 'center' }}>
          Platform Specifications
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
          {[
            ['Isolated Container Pool', 'Deploy Node.js/Express backends inside long-running containers. Caddy automatically proxies traffic to isolated host bindings dynamically.'],
            ['Secrets Key Vault', 'Mark environment variables as secrets to secure credentials. Keys are encrypted at-rest using AES-256-GCM and decrypted only at container runtime.'],
            ['Instant Rollbacks', 'Point your ingress domain route to any healthy historical deployment instantly (<1 second) with automatic Redis routing invalidation.'],
          ].map(([title, description]) => (
            <div key={title} className="glass-card" style={{ padding: 24, background: 'rgba(9, 17, 32, 0.45)' }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-primary)', marginBottom: 10 }}>{title}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: 13.5, lineHeight: 1.6 }}>{description}</div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
