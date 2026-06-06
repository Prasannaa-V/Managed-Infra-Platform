"use client";
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { rollbackDeployment } from '../lib/auth-api';
import { triggerToast } from './Toast';

export default function RollbackButton({ projectId, deploymentId }: { projectId: string; deploymentId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(timer);
  }, [confirming]);

  const handleRollback = async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }

    setLoading(true);
    setConfirming(false);
    triggerToast('Initiating rollback operation...', 'info');
    try {
      const ok = await rollbackDeployment(projectId, deploymentId);
      if (ok) {
        triggerToast('Rollback successful! Edge router routing table cache invalidated.', 'success');
        router.refresh();
      } else {
        triggerToast('Rollback failed.', 'error');
      }
    } catch (e: any) {
      triggerToast(e.message || 'Error executing rollback', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleRollback}
      disabled={loading}
      style={{
        padding: '6px 14px',
        borderRadius: 8,
        background: confirming ? 'rgba(244, 63, 94, 0.12)' : 'rgba(56, 189, 248, 0.08)',
        color: confirming ? 'var(--color-error)' : 'var(--color-primary)',
        border: `1px solid ${confirming ? 'var(--color-error)' : 'rgba(56, 189, 248, 0.25)'}`,
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer',
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        opacity: loading ? 0.6 : 1,
      }}
    >
      {loading ? 'Rolling back...' : (confirming ? 'Click to Confirm' : 'Rollback')}
    </button>
  );
}
