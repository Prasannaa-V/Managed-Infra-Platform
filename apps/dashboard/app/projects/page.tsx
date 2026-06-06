'use client';

import React, { useEffect, useState } from 'react';
import ProjectsClient from './ProjectsClient';
import { getProjects } from '../../lib/auth-api';
import { useRouter } from 'next/navigation';
import { getToken } from '../../lib/auth-api';

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    getProjects()
      .then(setProjects)
      .catch(() => router.replace('/login'))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <main style={{ maxWidth: 1160, margin: '0 auto', padding: '80px 24px', textAlign: 'center' }}>
        <div style={{ color: '#94a3b8', fontSize: 14 }}>Loading projects…</div>
      </main>
    );
  }

  return <ProjectsClient initialProjects={projects} />;
}
