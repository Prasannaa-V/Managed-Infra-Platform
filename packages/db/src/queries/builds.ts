import { query } from '../connection';
import type { Build } from '@mip/types';

export async function createBuild(build: Omit<Build, 'createdAt' | 'updatedAt'>) {
  const result = await query(
    `INSERT INTO builds (id, project_id, commit_sha, commit_message, branch, state)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [build.id, build.projectId, build.commitSha, build.commitMessage, build.branch, build.state]
  );
  return result.rows[0];
}

export async function getBuildById(buildId: string) {
  const result = await query('SELECT * FROM builds WHERE id = $1', [buildId]);
  return result.rows[0];
}

export async function getBuildsByProjectId(projectId: string, limit = 50) {
  const result = await query(
    `SELECT * FROM builds WHERE project_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [projectId, limit]
  );
  return result.rows;
}

export async function updateBuildState(buildId: string, state: string) {
  const result = await query(
    `UPDATE builds SET state = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
    [state, buildId]
  );
  return result.rows[0];
}

export async function updateBuildCompletion(buildId: string, state: string, errorMessage?: string) {
  const result = await query(
    `UPDATE builds 
     SET state = $1, completed_at = CURRENT_TIMESTAMP, error_message = $2, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $3 
     RETURNING *`,
    [state, errorMessage || null, buildId]
  );
  return result.rows[0];
}
