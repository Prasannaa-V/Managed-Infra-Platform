"use client";
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createDeployment } from '../lib/auth-api';
import { triggerToast } from './Toast';

export default function DeployButton({ projectId, onDeployTriggered }: { projectId: string; onDeployTriggered?: () => void }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleDeploy = async () => {
    setLoading(true);
    triggerToast('Initiating build deployment...', 'info');
    try {
      const data = await createDeployment(projectId);
      if (data && data.deploymentId) {
        triggerToast(`Deployment queued successfully! Build ID: ${data.buildId.slice(0, 12)}`, 'success');
        if (onDeployTriggered) onDeployTriggered();
        router.refresh();
      } else {
        triggerToast('Failed to trigger deployment.', 'error');
      }
    } catch (e: any) {
      triggerToast(e.message || 'Error triggering deployment', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDeploy}
      disabled={loading}
      className="glow-button"
      style={{
        padding: '10px 20px',
        borderRadius: 999,
        fontSize: 14,
        background: 'linear-gradient(135deg, var(--color-success), #059669)',
        boxShadow: '0 4px 15px rgba(16, 185, 129, 0.25)',
      }}
    >
      {loading ? 'Queueing build...' : 'Deploy Now'}
    </button>
  );
}