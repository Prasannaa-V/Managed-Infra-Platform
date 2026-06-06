"use client";
import React, { useState, useEffect } from 'react';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export function triggerToast(message: string, type: 'success' | 'error' | 'info' = 'success') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('show-toast', { detail: { message, type } }));
  }
}

export default function Toast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const handleToast = (e: Event) => {
      const customEvent = e as CustomEvent<{ message: string; type: 'success' | 'error' | 'info' }>;
      const { message, type } = customEvent.detail;
      const id = Math.random().toString(36).substring(2, 9);
      
      setToasts((prev) => [...prev, { id, message, type }]);

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    };

    window.addEventListener('show-toast', handleToast);
    return () => window.removeEventListener('show-toast', handleToast);
  }, []);

  const getBorderColor = (type: 'success' | 'error' | 'info') => {
    if (type === 'success') return 'var(--color-success)';
    if (type === 'error') return 'var(--color-error)';
    return 'var(--color-primary)';
  };

  const getIcon = (type: 'success' | 'error' | 'info') => {
    if (type === 'success') return '✓';
    if (type === 'error') return '✕';
    return 'ℹ';
  };

  const getIconColor = (type: 'success' | 'error' | 'info') => {
    if (type === 'success') return 'var(--color-success)';
    if (type === 'error') return 'var(--color-error)';
    return 'var(--color-primary)';
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 9999,
        display: 'grid',
        gap: 10,
        pointerEvents: 'none',
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          style={{
            pointerEvents: 'auto',
            padding: '14px 20px',
            borderRadius: 12,
            borderLeft: `4px solid ${getBorderColor(t.type)}`,
            background: 'rgba(10, 18, 30, 0.93)',
            backdropFilter: 'blur(8px)',
            color: '#fff',
            fontSize: 14,
            fontWeight: 500,
            boxShadow: '0 12px 30px rgba(0,0,0,0.4)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            minWidth: 280,
            maxWidth: 420,
            animation: 'slideIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
            border: '1px solid rgba(148, 163, 184, 0.08)',
          }}
        >
          <span style={{ fontSize: 16, fontWeight: 800, color: getIconColor(t.type) }}>
            {getIcon(t.type)}
          </span>
          <div style={{ flex: 1, wordBreak: 'break-word', lineHeight: 1.4 }}>{t.message}</div>
          <button
            onClick={() => setToasts((prev) => prev.filter((toast) => toast.id !== t.id))}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255, 255, 255, 0.4)',
              cursor: 'pointer',
              fontSize: 12,
              padding: 2,
            }}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
