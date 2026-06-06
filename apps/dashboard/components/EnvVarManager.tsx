"use client";
import React, { useState, useEffect } from 'react';
import { getEnvVars, setEnvVars, deleteEnvVar } from '../lib/auth-api';
import { triggerToast } from './Toast';

interface EnvVar {
  id?: string;
  key: string;
  value: string;
  isSecret: boolean;
}

export default function EnvVarManager({ projectId }: { projectId: string }) {
  const [variables, setVariables] = useState<EnvVar[]>([]);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newIsSecret, setNewIsSecret] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [deleteConfirmKey, setDeleteConfirmKey] = useState<string | null>(null);

  const fetchVariables = async () => {
    try {
      setLoading(true);
      const data = await getEnvVars(projectId);
      setVariables(data);
    } catch (err: any) {
      triggerToast(err.message || 'Failed to fetch environment variables.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVariables();
  }, [projectId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;

    setActionLoading(true);

    try {
      const formattedKey = newKey.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
      
      // Check if duplicate key exists
      if (variables.some((v) => v.key === formattedKey)) {
        triggerToast(`Environment variable "${formattedKey}" already exists.`, 'error');
        setActionLoading(false);
        return;
      }

      const payload = [
        ...variables.map((v) => ({ key: v.key, value: v.value, isSecret: v.isSecret })),
        { key: formattedKey, value: newValue.trim(), isSecret: newIsSecret },
      ];

      await setEnvVars(projectId, payload);
      setNewKey('');
      setNewValue('');
      setNewIsSecret(false);
      triggerToast(`Environment variable "${formattedKey}" added successfully!`, 'success');
      await fetchVariables();
    } catch (err: any) {
      triggerToast(err.message || 'Failed to add environment variable.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (keyToDelete: string) => {
    if (deleteConfirmKey !== keyToDelete) {
      setDeleteConfirmKey(keyToDelete);
      // Auto cancel after 4 seconds
      setTimeout(() => {
        setDeleteConfirmKey((current) => current === keyToDelete ? null : current);
      }, 4000);
      return;
    }

    setActionLoading(true);
    setDeleteConfirmKey(null);

    try {
      await deleteEnvVar(projectId, keyToDelete);
      triggerToast(`Environment variable "${keyToDelete}" deleted.`, 'success');
      await fetchVariables();
    } catch (err: any) {
      triggerToast(err.message || 'Failed to delete environment variable.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const toggleReveal = (key: string) => {
    setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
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
        Environment Variables
      </h2>
      <p style={{ margin: '0 0 20px', color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.5 }}>
        Inject custom configuration and secrets into your build and runtime containers.
      </p>

      {loading ? (
        <div style={{ color: 'var(--text-muted)', fontSize: 14, padding: '16px 0', textAlign: 'center' }}>
          Loading variables...
        </div>
      ) : variables.length === 0 ? (
        <div style={{ color: 'var(--text-muted)', fontSize: 14, padding: '24px 0', textAlign: 'center', fontStyle: 'italic', border: '1px dashed rgba(148,163,184,0.08)', borderRadius: 12, marginBottom: 20 }}>
          No environment variables defined yet.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 10, marginBottom: 24 }}>
          {variables.map((variable) => (
            <div
              key={variable.key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                padding: '12px 16px',
                borderRadius: 12,
                background: 'rgba(15, 23, 42, 0.4)',
                border: '1px solid rgba(148, 163, 184, 0.06)',
                transition: 'all 0.2s',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#f1f5f9', wordBreak: 'break-all', fontSize: 13.5 }}>
                    {variable.key}
                  </span>
                  {variable.isSecret && (
                    <span style={{ fontSize: 10, background: 'rgba(245, 158, 11, 0.12)', color: '#fbbf24', padding: '2px 6px', borderRadius: 4, fontWeight: 700 }}>
                      Secret
                    </span>
                  )}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                  {variable.isSecret && !revealedKeys[variable.key] ? '••••••••••••••••' : variable.value}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0, alignItems: 'center' }}>
                {variable.isSecret && (
                  <button
                    onClick={() => toggleReveal(variable.key)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--color-primary)',
                      cursor: 'pointer',
                      fontSize: 13,
                      padding: '4px 8px',
                      fontWeight: 500,
                    }}
                  >
                    {revealedKeys[variable.key] ? 'Hide' : 'Reveal'}
                  </button>
                )}
                <button
                  onClick={() => handleDelete(variable.key)}
                  disabled={actionLoading}
                  style={{
                    background: deleteConfirmKey === variable.key ? 'rgba(244, 63, 94, 0.12)' : 'none',
                    border: deleteConfirmKey === variable.key ? '1px solid rgba(244, 63, 94, 0.25)' : 'none',
                    borderRadius: 6,
                    color: 'var(--color-error)',
                    cursor: 'pointer',
                    fontSize: 13,
                    padding: deleteConfirmKey === variable.key ? '4px 8px' : '4px 6px',
                    fontWeight: 600,
                    transition: 'all 0.15s ease',
                  }}
                >
                  {deleteConfirmKey === variable.key ? 'Confirm?' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add New Key Form */}
      <form
        onSubmit={handleAdd}
        style={{
          display: 'grid',
          gap: 14,
          padding: 20,
          borderRadius: 16,
          background: 'rgba(15, 23, 42, 0.25)',
          border: '1px solid rgba(148, 163, 184, 0.06)',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--color-primary)' }}>Add Environment Variable</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <input
            type="text"
            placeholder="KEY (e.g. DATABASE_URL)"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            required
            disabled={actionLoading}
            className="form-input"
            style={{ fontSize: 13.5, background: 'rgba(15, 23, 42, 0.5)' }}
          />
          <input
            type="text"
            placeholder="Value"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            required
            disabled={actionLoading}
            className="form-input"
            style={{ fontSize: 13.5, background: 'rgba(15, 23, 42, 0.5)' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-light)', cursor: 'pointer', userSelect: 'none' }}>
            <input
              type="checkbox"
              checked={newIsSecret}
              onChange={(e) => setNewIsSecret(e.target.checked)}
              disabled={actionLoading}
              style={{ cursor: 'pointer', width: 15, height: 15 }}
            />
            Encrypt at rest (mark as secret)
          </label>
          <button
            type="submit"
            disabled={actionLoading || !newKey.trim() || !newValue.trim()}
            className="glow-button"
            style={{
              padding: '8px 18px',
              borderRadius: 8,
              fontSize: 13,
            }}
          >
            Add Variable
          </button>
        </div>
      </form>
    </section>
  );
}
