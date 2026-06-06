import { query } from '../connection';
import type { Deployment } from '@mip/types';

export async function createDeployment(deployment: Omit<Deployment, 'createdAt' | 'updatedAt'>) {
  const result = await query(
    `INSERT INTO deployments (id, build_id, project_id, state)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [deployment.id, deployment.buildId, deployment.projectId, deployment.state]
  );
  return result.rows[0];
}

export async function getDeploymentById(deploymentId: string) {
  const result = await query('SELECT * FROM deployments WHERE id = $1', [deploymentId]);
  return result.rows[0];
}

export async function getDeploymentsByProjectId(projectId: string, limit = 50) {
  const result = await query(
    `SELECT * FROM deployments WHERE project_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [projectId, limit]
  );
  return result.rows;
}

export async function updateDeploymentState(deploymentId: string, state: string) {
  const result = await query(
    `UPDATE deployments SET state = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
    [state, deploymentId]
  );
  return result.rows[0];
}

export async function updateDeploymentOrigin(
  deploymentId: string,
  currentOrigin: string,
  previousOrigin?: string
) {
  const result = await query(
    `UPDATE deployments 
     SET current_origin = $1, previous_origin = $2, updated_at = CURRENT_TIMESTAMP 
     WHERE id = $3 
     RETURNING *`,
    [currentOrigin, previousOrigin || null, deploymentId]
  );
  return result.rows[0];
}
