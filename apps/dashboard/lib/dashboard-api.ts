const isServer = typeof window === 'undefined';
const API_URL = isServer
  ? (process.env.NEXT_SERVER_API_URL || 'http://control-plane:3000')
  : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000');

async function dashboardFetch(path: string, init?: RequestInit) {
  const response = await fetch(`${API_URL}${path}`, {
    cache: 'no-store',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

export async function getProjects(userId = 'dev-user') {
  const body = await dashboardFetch(`/api/projects?userId=${encodeURIComponent(userId)}`);
  return body.data || [];
}

export async function getProject(projectId: string) {
  const body = await dashboardFetch(`/api/projects/${encodeURIComponent(projectId)}`);
  return body.data || null;
}

export async function getDeployments(projectId: string) {
  const body = await dashboardFetch(`/api/projects/${encodeURIComponent(projectId)}/deployments`);
  return body.data || [];
}

export async function createDeployment(projectId: string, payload?: { branch?: string; commitSha?: string }) {
  const body = await dashboardFetch(`/api/projects/${encodeURIComponent(projectId)}/deployments`, {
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
  const body = await dashboardFetch('/api/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return body.data || null;
}

export async function getEnvVars(projectId: string) {
  const body = await dashboardFetch(`/api/projects/${encodeURIComponent(projectId)}/env`);
  return body.data || [];
}

export async function setEnvVars(projectId: string, variables: { key: string; value: string; isSecret?: boolean }[]) {
  const body = await dashboardFetch(`/api/projects/${encodeURIComponent(projectId)}/env`, {
    method: 'POST',
    body: JSON.stringify({ variables }),
  });
  return body.success;
}

export async function deleteEnvVar(projectId: string, key: string) {
  const body = await dashboardFetch(`/api/projects/${encodeURIComponent(projectId)}/env/${encodeURIComponent(key)}`, {
    method: 'DELETE',
  });
  return body.success;
}

export async function rollbackDeployment(projectId: string, deploymentId: string) {
  const body = await dashboardFetch(`/api/projects/${encodeURIComponent(projectId)}/rollback`, {
    method: 'POST',
    body: JSON.stringify({ deploymentId }),
  });
  return body.success;
}

export async function updateProject(projectId: string, payload: {
  name?: string;
  buildCommand?: string;
  outputDirectory?: string;
  defaultBranch?: string;
  deploymentType?: string;
}) {
  const body = await dashboardFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return body.data || null;
}

