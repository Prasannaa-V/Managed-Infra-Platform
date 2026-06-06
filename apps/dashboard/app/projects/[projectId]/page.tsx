'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import ProjectDetailClient from './ProjectDetailClient';
import { getDeployments, getProject, getToken } from '../../../lib/auth-api';

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<any>(null);
  const [deployments, setDeployments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    Promise.all([getProject(projectId), getDeployments(projectId)])
      .then(([proj, deps]) => {
        if (!proj) setNotFound(true);
        else {
          setProject(proj);
          setDeployments(deps);
        }
      })
      .catch(() => router.replace('/login'))
      .finally(() => setLoading(false));
  }, [projectId, router]);

  if (loading) {
    return (
      <main style={{ maxWidth: 1160, margin: '0 auto', padding: '80px 24px', textAlign: 'center' }}>
        <div style={{ color: '#94a3b8', fontSize: 14 }}>Loading project…</div>
      </main>
    );
  }

  if (notFound) {
    return (
      <main style={{ maxWidth: 1160, margin: '0 auto', padding: '48px 24px 72px' }}>
        <h1>Project not found</h1>
        <Link href="/projects" style={{ color: '#8fb7ff' }}>Back to projects</Link>
      </main>
    );
  }

  return <ProjectDetailClient initialProject={project} initialDeployments={deployments} />;
}