import { query } from '../connection';

export interface UserRow {
  id: string;
  email: string;
  username: string;
  password_hash: string;
  github_id: number | null;
  created_at: Date;
  updated_at: Date;
}

export async function createUser(params: {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
}): Promise<UserRow> {
  const result = await query(
    `INSERT INTO users (id, email, username, password_hash, github_id)
     VALUES ($1, $2, $3, $4, NULL)
     ON CONFLICT (email) DO NOTHING
     RETURNING *`,
    [params.id, params.email, params.username, params.passwordHash]
  );
  return result.rows[0];
}

export async function getUserByEmail(email: string): Promise<UserRow | null> {
  const result = await query('SELECT * FROM users WHERE email = $1 LIMIT 1', [email]);
  return result.rows[0] ?? null;
}

export async function getUserById(id: string): Promise<UserRow | null> {
  const result = await query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
  return result.rows[0] ?? null;
}
