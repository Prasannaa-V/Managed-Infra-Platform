import { query } from '../connection';
import { generateId } from '@mip/utils';

export async function appendDeploymentLog(params: {
  buildId: string;
  chunk: string;
  stream?: 'stdout' | 'stderr';
}) {
  const result = await query(
    `INSERT INTO deployment_logs (id, build_id, chunk, stream)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [generateId(), params.buildId, params.chunk, params.stream || 'stdout']
  );

  return result.rows[0];
}