"use client";
import React, { useState } from 'react';
import Link from 'next/link';

export default function ProjectsClient({ initialProjects }: { initialProjects: any[] }) {
  const [projects, setProjects] = useState(initialProjects);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sort, setSort] = useState('newest');

  // Filter projects
  const filtered = projects.filter((project) => {
    const matchesSearch =
      project.name.toLowerCase().includes(search.toLowerCase()) ||
      project.repositoryUrl.toLowerCase().includes(search.toLowerCase());
    
    const matchesType = typeFilter === 'all' || project.deploymentType === typeFilter;
    
    return matchesSearch && matchesType;
  });

  // Sort projects
  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'name') {
      return a.name.localeCompare(b.name);
    }
    const dateA = new Date(a.createdAt).getTime();
    const dateB = new Date(b.createdAt).getTime();
    if (sort === 'oldest') {
      return dateA - dateB;
    }
    return dateB - dateA; // newest
  });

  return (
    <main className="animate-fade-in" style={{ maxWidth: 1160, margin: '0 auto', padding: '48px 24px 72px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', alignItems: 'end', marginBottom: 32 }}>
        <div>
          <div style={{ color: 'var(--color-primary)', fontSize: 13, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700 }}>
            Console
          </div>
          <h1 style={{ margin: '8px 0', fontSize: 'clamp(2rem, 5vw, 3.4rem)', fontWeight: 800, letterSpacing: '-0.03em' }}>
            Projects
          </h1>
          <p style={{ margin: 0, color: 'var(--text-muted)', maxWidth: 720, lineHeight: 1.7, fontSize: 15 }}>
            Select a project to review deploy health, streaming logs, environment keys, and route overrides.
          </p>
        </div>
        <div>
          <Link
            href="/projects/new"
            className="glow-button"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '12px 22px',
              borderRadius: 999,
              textDecoration: 'none',
              fontSize: 15,
            }}
          >
            + Create Project
          </Link>
        </div>
      </div>

      {/* Filters Bar */}
      <div
        className="glass-card"
        style={{
          padding: 16,
          marginBottom: 32,
          display: 'flex',
          gap: 16,
          flexWrap: 'wrap',
          alignItems: 'center',
          background: 'rgba(10, 18, 30, 0.45)',
          borderRadius: 16,
        }}
      >
        <div style={{ flex: 1, minWidth: 260, position: 'relative' }}>
          <input
            type="text"
            placeholder="Search projects by name or repo URL..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="form-input"
            style={{
              paddingLeft: 38,
              background: 'rgba(5, 8, 15, 0.5)',
            }}
          />
          <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', opacity: 0.4, fontSize: 16 }}>
            🔍
          </span>
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Type</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="form-input"
              style={{ padding: '8px 12px', fontSize: 13, width: 140, background: 'rgba(5, 8, 15, 0.5)' }}
            >
              <option value="all">All Types</option>
              <option value="static">Static Web</option>
              <option value="node_runtime">Node.js Server</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Sort</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="form-input"
              style={{ padding: '8px 12px', fontSize: 13, width: 140, background: 'rgba(5, 8, 15, 0.5)' }}
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Projects Grid */}
      {sorted.length === 0 ? (
        <div
          className="glass-card"
          style={{
            padding: '64px 24px',
            textAlign: 'center',
            background: 'rgba(10, 18, 32, 0.3)',
            borderStyle: 'dashed',
            borderColor: 'rgba(148, 163, 184, 0.15)',
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 16 }}>📂</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>No matching projects found</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, maxWidth: 460, margin: '0 auto' }}>
            {search || typeFilter !== 'all'
              ? 'Try adjusting your search keywords or clear filters to see all active projects.'
              : 'Create a project using the button in the top right to deploy your repository.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
          {sorted.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="glass-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: 24,
                textDecoration: 'none',
                color: 'inherit',
                minHeight: 220,
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
                  <h2 style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em', margin: 0, color: '#fff' }}>
                    {project.name}
                  </h2>
                  <span className={`badge ${project.deploymentType === 'node_runtime' ? 'badge-runtime' : 'badge-static'}`}>
                    {project.deploymentType === 'node_runtime' ? 'Node' : 'Static'}
                  </span>
                </div>
                
                <div style={{ marginTop: 14, color: 'var(--text-muted)', fontSize: 13, display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ opacity: 0.6 }}>📦</span>
                    <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', color: 'var(--text-light)' }}>
                      {project.repositoryUrl.replace('https://github.com/', '')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ opacity: 0.6 }}>🌿</span>
                    <span>tracking: <strong style={{ color: 'var(--text-light)' }}>{project.defaultBranch}</strong></span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: 24,
                  paddingTop: 16,
                  borderTop: '1px solid rgba(148, 163, 184, 0.08)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'var(--color-primary)',
                }}
              >
                <span>View Dashboard</span>
                <span>→</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
