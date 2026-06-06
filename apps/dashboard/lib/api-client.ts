import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function getProjects() {
  const response = await apiClient.get('/api/projects');
  return response.data;
}

export async function getProject(projectId: string) {
  const response = await apiClient.get(`/api/projects/${projectId}`);
  return response.data;
}

export async function createProject(data: any) {
  const response = await apiClient.post('/api/projects', data);
  return response.data;
}
