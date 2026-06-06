"use client";
import React, { useState } from 'react';
import { updateProject } from '../lib/auth-api';
import { triggerToast } from './Toast';

interface ProjectSettings {
  defaultBranch: string;
  buildCommand: string;
  outputDirectory: string;
  deploymentType: string;
}

export default function ProjectSettingsManager({
  projectId,
  initialSettings,
  onSettingsSaved,
}: {
  projectId: string;
  initialSettings: ProjectSettings;
  onSettingsSaved?: (updated: ProjectSettings) => void;
}) {
  const [defaultBranch, setDefaultBranch] = useState(initialSettings.defaultBranch || 'main');
  const [buildCommand, setBuildCommand] = useState(initialSettings.buildCommand || '');
  const [outputDirectory, setOutputDirectory] = useState(initialSettings.outputDirectory || '');
  const [deploymentType, setDeploymentType] = useState(initialSettings.deploymentType || 'static');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const updated = await updateProject(projectId, {
        defaultBranch,
        buildCommand,
        outputDirectory,
        deploymentType,
      });

      if (updated) {
        triggerToast('Project settings saved successfully!', 'success');
        if (onSettingsSaved) {
          onSettingsSaved({
            defaultBranch: updated.defaultBranch,
            buildCommand: updated.buildCommand,
            outputDirectory: updated.outputDirectory,
            deploymentType: updated.deploymentType,
          });
        }
      } else {
        throw new Error('Failed to update project settings.');
      }
    } catch (err: any) {
      triggerToast(err.message || 'Error saving settings.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      className="glass-card"
      style={{
        padding: 24,
        background: 'rgba(9, 17, 32, 0.76)',
      }}
    >
      <h2 style={{ marginTop: 0, marginBottom: 8, fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>
        Project Settings
      </h2>
      <p style={{ margin: '0 0 20px', color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.5 }}>
        Modify build scripts, branch tracking, and runtime configurations for this project.
      </p>

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="settings-branch" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Default Branch</label>
            <input
              type="text"
              id="settings-branch"
              value={defaultBranch}
              onChange={(e) => setDefaultBranch(e.target.value)}
              required
              disabled={loading}
              className="form-input"
              style={{ background: 'rgba(15, 23, 42, 0.5)' }}
            />
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="settings-type" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Deployment Type</label>
            <select
              id="settings-type"
              value={deploymentType}
              onChange={(e) => setDeploymentType(e.target.value)}
              disabled={loading}
              className="form-input"
              style={{ background: 'rgba(15, 23, 42, 0.5)' }}
            >
              <option value="static">Static Website</option>
              <option value="node_runtime">Node.js Server</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="settings-build" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Build Command</label>
            <input
              type="text"
              id="settings-build"
              value={buildCommand}
              onChange={(e) => setBuildCommand(e.target.value)}
              required
              disabled={loading}
              className="form-input"
              style={{ background: 'rgba(15, 23, 42, 0.5)' }}
            />
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="settings-output" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Output Directory</label>
            <input
              type="text"
              id="settings-output"
              value={outputDirectory}
              onChange={(e) => setOutputDirectory(e.target.value)}
              required
              disabled={loading}
              className="form-input"
              style={{ background: 'rgba(15, 23, 42, 0.5)' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
          <button
            type="submit"
            disabled={loading}
            className="glow-button"
            style={{
              padding: '10px 24px',
              borderRadius: 8,
              fontSize: 13.5,
            }}
          >
            {loading ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </section>
  );
}
