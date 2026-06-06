"use client";
import React, { useEffect, useRef, useState } from 'react';
import { triggerToast } from './Toast';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export default function SSELogViewer({
  buildId,
  title = 'Live build logs',
  height = 320,
}: {
  buildId: string;
  title?: string;
  height?: number;
}) {
  const [lines, setLines] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const esRef = useRef<EventSource | null>(null);
  const logContainerRef = useRef<HTMLDivElement>(null);

  const formatLogTime = (timestamp?: string) => {
    try {
      const d = timestamp ? new Date(timestamp) : new Date();
      if (Number.isNaN(d.getTime())) return timestamp || '';
      return d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour12: true,
      }) + ' IST';
    } catch {
      return timestamp || '';
    }
  };

  useEffect(() => {
    setLines([]); // Reset logs when build changes
    const url = `${API_URL}/api/builds/${encodeURIComponent(buildId)}/logs/stream`;
    const es = new EventSource(url);
    esRef.current = es;

    es.addEventListener('log', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        setLines((l) => [...l, `[${formatLogTime(data.timestamp)}] ${data.stream}: ${data.chunk}`]);
      } catch (e) {
        setLines((l) => [...l, ev.data]);
      }
    });

    es.addEventListener('error', () => {
      // keep the connection alive; EventSource will retry
    });

    return () => {
      es.close();
    };
  }, [buildId]);

  // Auto-scroll to bottom on new logs
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [lines]);

  const handleCopy = () => {
    if (lines.length === 0) {
      triggerToast('No logs to copy', 'error');
      return;
    }
    navigator.clipboard.writeText(lines.join('\n'));
    triggerToast('Logs copied to clipboard!', 'success');
  };

  const handleDownload = () => {
    if (lines.length === 0) {
      triggerToast('No logs to download', 'error');
      return;
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `build-${buildId}.log`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast('Log file download started.', 'success');
  };

  const handleClear = () => {
    setLines([]);
    triggerToast('Logs viewer display cleared.', 'info');
  };

  // Filter logs based on search term
  const filtered = lines.filter((line) =>
    line.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section
      className="glass-card"
      style={{
        overflow: 'hidden',
        background: 'rgba(7, 15, 28, 0.72)',
      }}
    >
      {/* Header Panel */}
      <div
        style={{
          padding: '14px 20px',
          borderBottom: '1px solid rgba(148, 163, 184, 0.1)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <strong style={{ fontSize: 13, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--color-primary)' }}>
            {title}
          </strong>
          <span style={{ fontSize: 11, background: 'rgba(148, 163, 184, 0.08)', color: 'var(--text-muted)', padding: '2px 6px', borderRadius: 4 }}>
            build: {buildId.slice(0, 12)}
          </span>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            onClick={handleCopy}
            className="form-input"
            style={{ padding: '4px 10px', fontSize: 11, width: 'auto', background: 'rgba(148, 163, 184, 0.08)', cursor: 'pointer' }}
          >
            📋 Copy
          </button>
          <button
            onClick={handleDownload}
            className="form-input"
            style={{ padding: '4px 10px', fontSize: 11, width: 'auto', background: 'rgba(148, 163, 184, 0.08)', cursor: 'pointer' }}
          >
            ⬇ Download
          </button>
          <button
            onClick={handleClear}
            className="form-input"
            style={{ padding: '4px 10px', fontSize: 11, width: 'auto', background: 'rgba(244, 63, 94, 0.08)', borderColor: 'rgba(244, 63, 94, 0.2)', color: 'var(--color-error)', cursor: 'pointer' }}
          >
            🗑 Clear
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div style={{ padding: '10px 16px', background: 'rgba(5, 8, 15, 0.25)', borderBottom: '1px solid rgba(148, 163, 184, 0.06)' }}>
        <input
          type="text"
          placeholder="Filter logs by term (e.g. error, build, npm)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="form-input"
          style={{ padding: '6px 12px', fontSize: 12, background: 'rgba(15, 23, 42, 0.3)' }}
        />
      </div>

      {/* Logs Window */}
      <div
        ref={logContainerRef}
        style={{
          fontFamily: 'var(--font-mono)',
          whiteSpace: 'pre-wrap',
          color: '#e2e8f0',
          padding: 16,
          minHeight: height,
          maxHeight: height,
          overflow: 'auto',
          lineHeight: 1.6,
          fontSize: 12.5,
        }}
      >
        {filtered.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '48px 0' }}>
            {lines.length === 0 ? 'Waiting for build stream logs...' : 'No logs matches your filter term.'}
          </div>
        ) : (
          filtered.map((ln, idx) => {
            const isError = ln.includes('stderr:') || ln.includes('ERROR:') || ln.includes('failed');
            const isWarning = ln.includes('WARNING:');
            const isSuccess = ln.includes('completed') || ln.includes('successfully');
            
            let color = 'inherit';
            if (isError) color = 'var(--color-error)';
            else if (isWarning) color = 'var(--color-warning)';
            else if (isSuccess) color = 'var(--color-success)';

            return (
              <div key={idx} style={{ color, borderBottom: '1px solid rgba(148, 163, 184, 0.02)', padding: '2px 0' }}>
                {ln}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
