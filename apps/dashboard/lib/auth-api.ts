'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

interface AuthState {
  token: string | null;
  user: { id: string; email: string; username: string } | null;
}

function getStoredAuth(): AuthState {
  if (typeof window === 'undefined') return { token: null, user: null };
  try {
    const token = localStorage.getItem('mip_token');
    const userStr = localStorage.getItem('mip_user');
    const user = userStr ? JSON.parse(userStr) : null;
    return { token, user };
  } catch {
    return { token: null, user: null };
  }
}

export function storeAuth(token: string, user: { id: string; email: string; username: string }) {
  localStorage.setItem('mip_token', token);
  localStorage.setItem('mip_user', JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem('mip_token');
  localStorage.removeItem('mip_user');
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('mip_token');
}

export function getUser(): { id: string; email: string; username: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const str = localStorage.getItem('mip_user');
    return str ? JSON.parse(str) : null;
  } catch {
    return null;
  }
}

async function authFetch(path: string, init?: RequestInit) {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  });

  if (response.status === 401) {
    clearAuth();
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    throw new Error('Session expired. Please log in again.');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body?.error?.message || `Request failed: ${response.status}`);
  }

  return response.json();
}

export async function register(email: string, password: string, username: string) {
  const body = await authFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, username }),
  });
  if (body.success) {
    storeAuth(body.data.token, body.data.user);
  }
  return body;
}

export async function login(email: string, password: string) {
  const body = await authFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (body.success) {
    storeAuth(body.data.token, body.data.user);
  }
  return body;
}

export async function getProjects() {
  const body = await authFetch('/api/projects');
  return body.data || [];
}

export async function getProject(projectId: string) {
  const body = await authFetch(`/api/projects/${encodeURIComponent(projectId)}`);
  return body.data || null;
}

export async function getDeployments(projectId: string) {
  const body = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/deployments`);
  return body.data || [];
}

export async function createDeployment(projectId: string, payload?: { branch?: string; commitSha?: string }) {
  const body = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/deployments`, {
    method: 'POST',
    body: JSON.stringify(payload || {}),
  });
  return body.data || null;
}

export async function createProject(payload: {
  name: string;
  repositoryUrl: string;
  defaultBranch?: string;
  buildCommand?: string;
  outputDirectory?: string;
  framework?: string;
  deploymentType?: string;
}) {
  const body = await authFetch('/api/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return body.data || null;
}

export async function getEnvVars(projectId: string) {
  const body = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/env`);
  return body.data || [];
}

export async function setEnvVars(
  projectId: string,
  variables: { key: string; value: string; isSecret?: boolean }[]
) {
  const body = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/env`, {
    method: 'POST',
    body: JSON.stringify({ variables }),
  });
  return body.success;
}

export async function deleteEnvVar(projectId: string, key: string) {
  const body = await authFetch(
    `/api/projects/${encodeURIComponent(projectId)}/env/${encodeURIComponent(key)}`,
    { method: 'DELETE' }
  );
  return body.success;
}

export async function rollbackDeployment(projectId: string, deploymentId: string) {
  const body = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/rollback`, {
    method: 'POST',
    body: JSON.stringify({ deploymentId }),
  });
  return body.success;
}

export async function updateProject(
  projectId: string,
  payload: {
    name?: string;
    buildCommand?: string;
    outputDirectory?: string;
    defaultBranch?: string;
    deploymentType?: string;
  }
) {
  const body = await authFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return body.data || null;
}

/**
 * Hook: checks if the user is authenticated, redirects to /login if not.
 */
export function useRequireAuth() {
  const router = useRouter();
  const [auth, setAuth] = useState<AuthState>({ token: null, user: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = getStoredAuth();
    if (!stored.token) {
      router.replace('/login');
    } else {
      setAuth(stored);
      setLoading(false);
    }
  }, [router]);

  return { ...auth, loading };
}
