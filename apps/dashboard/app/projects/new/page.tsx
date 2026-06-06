"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createProject } from '../../../lib/auth-api';
import { triggerToast } from '../../../components/Toast';

export default function NewProjectPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    repositoryUrl: '',
    defaultBranch: 'main',
    buildCommand: 'npm run build',
    outputDirectory: 'dist',
    framework: 'custom',
    deploymentType: 'static',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!formData.name || !formData.repositoryUrl) {
        throw new Error('Project Name and Repository URL are required.');
      }

      const project = await createProject({
        name: formData.name,
        repositoryUrl: formData.repositoryUrl,
        defaultBranch: formData.defaultBranch,
        buildCommand: formData.buildCommand,
        outputDirectory: formData.outputDirectory,
        framework: formData.framework,
        deploymentType: formData.deploymentType,
      });

      if (project) {
        triggerToast(`Project "${formData.name}" created successfully!`, 'success');
        router.push('/projects');
        router.refresh();
      } else {
        throw new Error('Failed to create project.');
      }
    } catch (err: any) {
      triggerToast(err.message || 'An error occurred while creating the project.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="animate-fade-in" style={{ maxWidth: 640, margin: '0 auto', padding: '48px 24px 72px' }}>
      <div style={{ marginBottom: 28 }}>
        <Link href="/projects" style={{ color: 'var(--color-primary)', textDecoration: 'none', fontSize: 13, fontWeight: 600 }}>
          ← Back to projects
        </Link>
        <h1 style={{ margin: '12px 0 6px', fontSize: 32, fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>
          Create a new project
        </h1>
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 15 }}>
          Configure git settings and build parameters for your deployment.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="glass-card"
        style={{
          display: 'grid',
          gap: 20,
          padding: 32,
          background: 'rgba(9, 17, 32, 0.76)',
        }}
      >
        <div style={{ display: 'grid', gap: 6 }}>
          <label htmlFor="name" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Project Name</label>
          <input
            type="text"
            id="name"
            name="name"
            placeholder="my-cool-site"
            value={formData.name}
            onChange={handleChange}
            required
            className="form-input"
          />
        </div>

        <div style={{ display: 'grid', gap: 6 }}>
          <label htmlFor="repositoryUrl" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Repository URL (Git HTTPS)</label>
          <input
            type="url"
            id="repositoryUrl"
            name="repositoryUrl"
            placeholder="https://github.com/username/repo.git"
            value={formData.repositoryUrl}
            onChange={handleChange}
            required
            className="form-input"
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="defaultBranch" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Default Branch</label>
            <input
              type="text"
              id="defaultBranch"
              name="defaultBranch"
              value={formData.defaultBranch}
              onChange={handleChange}
              className="form-input"
            />
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="deploymentType" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Deployment Type</label>
            <select
              id="deploymentType"
              name="deploymentType"
              value={formData.deploymentType}
              onChange={handleChange}
              className="form-input"
            >
              <option value="static">Static Website</option>
              <option value="node_runtime">Node.js Server</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="buildCommand" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Build Command</label>
            <input
              type="text"
              id="buildCommand"
              name="buildCommand"
              value={formData.buildCommand}
              onChange={handleChange}
              className="form-input"
            />
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="outputDirectory" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Output Directory</label>
            <input
              type="text"
              id="outputDirectory"
              name="outputDirectory"
              value={formData.outputDirectory}
              onChange={handleChange}
              className="form-input"
            />
          </div>
        </div>

        <div style={{ display: 'grid', gap: 6 }}>
          <label htmlFor="framework" style={{ fontWeight: 600, fontSize: 13, color: 'var(--color-primary)' }}>Framework Preset</label>
          <select
            id="framework"
            name="framework"
            value={formData.framework}
            onChange={handleChange}
            className="form-input"
          >
            <option value="custom">Custom / None</option>
            <option value="nextjs">Next.js</option>
            <option value="react">Create React App / Vite</option>
            <option value="vue">Vue / Nuxt</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="glow-button"
          style={{
            marginTop: 10,
            padding: '14px 20px',
            borderRadius: 999,
            fontSize: 15.5,
          }}
        >
          {loading ? 'Creating...' : 'Create Project'}
        </button>
      </form>
    </main>
  );
}
