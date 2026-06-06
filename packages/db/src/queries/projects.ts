import { query } from '../connection';
import type { Project } from '@mip/types';

export async function createProject(project: Omit<Project, 'createdAt' | 'updatedAt'>) {
  const result = await query(
    `INSERT INTO projects (id, user_id, name, slug, github_installation_id, repository_name, 
     repository_url, default_branch, build_command, output_directory, framework, deployment_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING *`,
    [
      project.id,
      project.userId,
      project.name,
      project.slug,
      project.gitHubInstallationId,
      project.repositoryName,
      project.repositoryUrl,
      project.defaultBranch,
      project.buildCommand,
      project.outputDirectory,
      project.framework,
      project.deploymentType,
    ]
  );
  return result.rows[0];
}

export async function getProjectById(projectId: string) {
  const result = await query('SELECT * FROM projects WHERE id = $1', [projectId]);
  return result.rows[0];
}

export async function getProjectsByUserId(userId: string) {
  const result = await query('SELECT * FROM projects WHERE user_id = $1 ORDER BY created_at DESC', [
    userId,
  ]);
  return result.rows;
}

export async function updateProject(projectId: string, updates: Partial<Project>) {
  const fields = Object.entries(updates)
    .map(([key, _], index) => `${key} = $${index + 2}`)
    .join(', ');
  const values = Object.values(updates);

  const result = await query(
    `UPDATE projects SET ${fields}, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
    [projectId, ...values]
  );
  return result.rows[0];
}

export async function deleteProject(projectId: string) {
  await query('DELETE FROM projects WHERE id = $1', [projectId]);
}
