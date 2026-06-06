"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import SSELogViewer from '../../../components/SSELogViewer';
import EnvVarManager from '../../../components/EnvVarManager';
import RollbackButton from '../../../components/RollbackButton';
import DeployButton from '../../../components/DeployButton';
import ProjectSettingsManager from '../../../components/ProjectSettingsManager';
import { getDeployments, getProject } from '../../../lib/auth-api';
import { triggerToast } from '../../../components/Toast';

function formatDate(value: string | Date | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour12: true,
  }) + ' IST';
}

export default function ProjectDetailClient({
  initialProject,
  initialDeployments,
}: {
  initialProject: any;
  initialDeployments: any[];
}) {
  const [project, setProject] = useState(initialProject);
  const [deployments, setDeployments] = useState(initialDeployments);
  const [copied, setCopied] = useState(false);

  const refreshData = async () => {
    try {
      const [projData, deplsData] = await Promise.all([
        getProject(project.id),
        getDeployments(project.id),
      ]);
      if (projData) setProject(projData);
      if (deplsData) setDeployments(deplsData);
    } catch (e) {
      console.error('Failed to poll updates:', e);
    }
  };

  // Poll real-time updates when any deployment is in progress
  useEffect(() => {
    const activeStates = ['queued', 'preparing', 'building', 'uploading', 'routing'];
    const hasActive = deployments.some((d) => activeStates.includes(d.state));

    if (!hasActive) return;

    const interval = setInterval(() => {
      refreshData();
    }, 2500);

    return () => clearInterval(interval);
  }, [deployments, project.id]);

  const handleCopyLink = () => {
    const url = `http://${project.slug}.localhost:8000/`;
    navigator.clipboard.writeText(url);
    triggerToast('Deployment routing link copied!', 'success');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const latestDeployment = deployments[0];
  const activeDeployment = deployments.find(d => d.isActive);
  const totalDeployments = deployments.length;
  const healthyDeploymentsCount = deployments.filter(d => d.state === 'healthy').length;
  const successRate = totalDeployments > 0 ? Math.round((healthyDeploymentsCount / totalDeployments) * 100) : 100;

  return (
    <main className="animate-fade-in" style={{ maxWidth: 1160, margin: '0 auto', padding: '40px 24px 72px' }}>
      {/* Header breadcrumbs & project actions */}
      <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <Link href="/projects" style={{ color: 'var(--color-primary)', textDecoration: 'none', fontSize: 13, fontWeight: 600 }}>
            ← Back to console
          </Link>
          <h1 style={{ margin: '8px 0 6px', fontSize: 'clamp(2rem, 5vw, 3rem)', fontWeight: 800, letterSpacing: '-0.02em', color: '#fff' }}>
            {project.name}
          </h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 14, color: 'var(--text-muted)' }}>
            <span>{project.repositoryUrl}</span>
            <span>•</span>
            <span>tracking: <strong style={{ color: 'var(--text-light)' }}>{project.defaultBranch}</strong></span>
          </div>
        </div>
        <DeployButton projectId={project.id} onDeployTriggered={refreshData} />
      </div>

      {/* Telemetry Metrics Widget Grid */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 16,
          marginBottom: 32,
        }}
      >
        {/* Metric 1: Ingress Endpoint URL */}
        <div className="glass-card" style={{ padding: 18, background: 'rgba(10, 18, 30, 0.45)' }}>
          <div style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em' }}>
            Ingress Endpoint
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, margin: '12px 0 8px', color: '#fff', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
            {project.slug}.localhost
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <a
              href={`http://${project.slug}.localhost:8000/`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--color-primary)', textDecoration: 'none', fontSize: 13, fontWeight: 600 }}
            >
              Visit Website ↗
            </a>
            <button
              onClick={handleCopyLink}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                padding: 0,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#fff')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
            >
              {copied ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
        </div>

        {/* Metric 2: Deployment Health Status */}
        <div className="glass-card" style={{ padding: 18, background: 'rgba(10, 18, 30, 0.45)' }}>
          <div style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em' }}>
            Routing Status
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '14px 0 8px' }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: activeDeployment ? 'var(--color-success)' : 'var(--color-error)',
                boxShadow: `0 0 8px ${activeDeployment ? 'var(--color-success)' : 'var(--color-error)'}`,
              }}
            />
            <span style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>
              {activeDeployment ? 'Active Ingress' : 'Inactive'}
            </span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {activeDeployment ? `Serving build: ${activeDeployment.buildId.slice(0, 12)}` : 'Deploy a build to assign route'}
          </div>
        </div>

        {/* Metric 3: Success rate ratio */}
        <div className="glass-card" style={{ padding: 18, background: 'rgba(10, 18, 30, 0.45)' }}>
          <div style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em' }}>
            Deploy Success Rate
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, margin: '6px 0', color: '#fff' }}>
            {successRate}%
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {healthyDeploymentsCount} / {totalDeployments} builds successful
          </div>
        </div>

        {/* Metric 4: Platform Engine Specs */}
        <div className="glass-card" style={{ padding: 18, background: 'rgba(10, 18, 30, 0.45)' }}>
          <div style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em' }}>
            Execution Engine
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, margin: '12px 0 8px', color: '#fff' }}>
            {project.deploymentType === 'node_runtime' ? 'Isolated Node Container' : 'Static S3 Bucket'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {project.deploymentType === 'node_runtime' ? 'Dynamic proxy routing' : 'Direct file server'}
          </div>
        </div>
      </section>

      {/* Main Details grid */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 24, alignItems: 'start' }}>
        
        {/* Left Side: Metadata, Settings, Env vars */}
        <div style={{ display: 'grid', gap: 24 }}>
          {/* Metadata Properties */}
          <div className="glass-card" style={{ padding: 22 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 700, borderBottom: '1px solid rgba(148, 163, 184, 0.08)', paddingBottom: 8 }}>
              Project Architecture
            </h3>
            <div style={{ display: 'grid', gap: 6 }}>
              {[
                ['Default branch', project.defaultBranch],
                ['Framework Preset', project.framework],
                ['Routing mode', project.deploymentType === 'node_runtime' ? 'Container Port' : 'Static CDN'],
                ['Build Command', project.buildCommand || 'None'],
                ['Output Directory', project.outputDirectory || 'None'],
                ['Created On', formatDate(project.createdAt)],
              ].map(([label, value]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '10px 0', borderBottom: '1px solid rgba(148, 163, 184, 0.04)' }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 13.5 }}>{label}</span>
                  <span style={{ textAlign: 'right', maxWidth: 220, fontSize: 13.5, fontWeight: 500, color: 'var(--text-light)', wordBreak: 'break-all' }}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          <EnvVarManager projectId={project.id} />
          
          <ProjectSettingsManager
            projectId={project.id}
            initialSettings={{
              defaultBranch: project.defaultBranch || 'main',
              buildCommand: project.buildCommand || '',
              outputDirectory: project.outputDirectory || '',
              deploymentType: project.deploymentType || 'static',
            }}
            onSettingsSaved={(updated) => {
              setProject((prev: any) => prev ? { ...prev, ...updated } : null);
            }}
          />
        </div>

        {/* Right Side: SSE log panel, deployments timeline list */}
        <div style={{ display: 'grid', gap: 24 }}>
          {/* SSE Logs */}
          {latestDeployment ? (
            <SSELogViewer buildId={latestDeployment.buildId} title="Live streaming build logs" height={320} />
          ) : (
            <div className="glass-card" style={{ padding: 22, textAlign: 'center', color: 'var(--text-muted)' }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700, color: '#fff', textAlign: 'left' }}>Latest Build Logs</h3>
              <p style={{ padding: '36px 0', fontSize: 14 }}>No build deployment triggered yet. Click "Deploy Now" to queue the first build.</p>
            </div>
          )}

          {/* Deployments History List */}
          <section className="glass-card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 18 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Deployment Pipeline History</h3>
              <span className="badge badge-static" style={{ textTransform: 'lowercase', background: 'rgba(148,163,184,0.08)', color: 'var(--text-muted)' }}>
                {deployments.length} deployments
              </span>
            </div>

            {deployments.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 14, textAlign: 'center', padding: '36px 0', fontStyle: 'italic' }}>
                No deployment history.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {deployments.map((deployment: any) => {
                  let statusBorderColor = 'rgba(148, 163, 184, 0.1)';
                  if (deployment.state === 'healthy') statusBorderColor = 'var(--color-success)';
                  else if (deployment.state === 'failed') statusBorderColor = 'var(--color-error)';
                  else statusBorderColor = 'var(--color-warning)';

                  return (
                    <div
                      key={deployment.id}
                      style={{
                        padding: 16,
                        borderRadius: 14,
                        background: 'rgba(15, 23, 42, 0.35)',
                        border: '1px solid rgba(148, 163, 184, 0.08)',
                        borderLeft: `4px solid ${statusBorderColor}`,
                        boxShadow: deployment.isActive ? '0 0 15px rgba(16, 185, 129, 0.1)' : 'none',
                        borderColor: deployment.isActive ? 'rgba(16, 185, 129, 0.35)' : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            className={`badge ${
                              deployment.state === 'healthy' ? 'badge-healthy' : (deployment.state === 'failed' ? 'badge-failed' : 'badge-building')
                            }`}
                          >
                            {deployment.state}
                          </span>
                          {deployment.isActive && (
                            <span
                              style={{
                                fontSize: 10,
                                background: 'rgba(16, 185, 129, 0.15)',
                                color: 'var(--color-success)',
                                padding: '2px 6px',
                                borderRadius: 4,
                                fontWeight: 700,
                                animation: 'pulseGlow 2s infinite',
                              }}
                            >
                              Live Ingress
                            </span>
                          )}
                        </div>
                        <span style={{ color: 'var(--text-muted)', fontSize: 12.5, fontFamily: 'var(--font-mono)' }}>
                          {deployment.id}
                        </span>
                      </div>
                      
                      <div style={{ marginTop: 12, color: 'var(--text-light)', fontSize: 13.5, lineHeight: 1.6 }}>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <span style={{ opacity: 0.6 }}>🛠</span>
                          <span>Build Ref: <strong style={{ color: '#fff', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{deployment.buildId}</strong></span>
                        </div>
                        {deployment.currentOrigin && (
                          <div style={{ display: 'flex', gap: 4, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                            <span style={{ opacity: 0.6 }}>🔗</span>
                            <span>Target: <strong style={{ color: '#fff', fontSize: 12.5 }}>{deployment.currentOrigin}</strong></span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginTop: 10, paddingTop: 8, borderTop: '1px solid rgba(148, 163, 184, 0.04)' }}>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            Updated: {formatDate(deployment.updatedAt)}
                          </div>
                          {deployment.state === 'healthy' && !deployment.isActive && (
                            <RollbackButton projectId={project.id} deploymentId={deployment.id} />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
