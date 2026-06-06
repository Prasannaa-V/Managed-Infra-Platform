import { query } from '../connection';

export async function tryInsertIdempotencyKey(
  key: string,
  userId?: string | null,
  action?: string | null,
  response?: any | null,
  expiresAt?: string | null
): Promise<boolean> {
  const result = await query(
    `INSERT INTO idempotency_keys (key, user_id, action, response, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (key) DO NOTHING
     RETURNING *`,
    [key, userId || null, action || null, response ? JSON.stringify(response) : null, expiresAt || null]
  );

  return result && result.rows && result.rows.length > 0;
}

export async function getIdempotencyKey(key: string): Promise<any | null> {
  const result = await query(`SELECT * FROM idempotency_keys WHERE key = $1 LIMIT 1`, [key]);
  return result.rows[0] || null;
}
