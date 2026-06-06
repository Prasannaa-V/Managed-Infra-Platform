import { query } from '../connection';
import type { EnvironmentVariable } from '@mip/types';
import { generateEnvironmentVariableId, encrypt, decrypt } from '@mip/utils';

function safeEncrypt(value: string): string {
  try {
    return 'enc:' + encrypt(value);
  } catch (err) {
    console.error('Failed to encrypt secret', err);
    throw err;
  }
}

function safeDecrypt(value: string): string {
  if (value.startsWith('enc:')) {
    try {
      return decrypt(value.slice(4));
    } catch (err) {
      console.error('Failed to decrypt secret', err);
      return value;
    }
  }
  return value;
}

export async function setEnvironmentVariables(
  projectId: string,
  variables: Omit<EnvironmentVariable, 'id' | 'projectId' | 'createdAt'>[]
) {
  for (const variable of variables) {
    const valueToStore = variable.isSecret ? safeEncrypt(variable.value) : variable.value;
    await query(
      `INSERT INTO environment_variables (id, project_id, key, value, is_secret)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (project_id, key) DO UPDATE SET value = $4, is_secret = $5`,
      [generateEnvironmentVariableId(), projectId, variable.key, valueToStore, variable.isSecret]
    );
  }
}

export async function getEnvironmentVariables(projectId: string) {
  const result = await query(
    'SELECT * FROM environment_variables WHERE project_id = $1',
    [projectId]
  );
  return result.rows.map((row: any) => ({
    ...row,
    value: row.is_secret ? safeDecrypt(row.value) : row.value,
  }));
}

export async function getEnvironmentVariablesByProjectId(projectId: string) {
  const result = await query(
    `SELECT key, value, is_secret FROM environment_variables WHERE project_id = $1`,
    [projectId]
  );
  return result.rows.reduce(
    (acc: Record<string, string>, row: any) => {
      acc[row.key] = row.is_secret ? safeDecrypt(row.value) : row.value;
      return acc;
    },
    {} as Record<string, string>
  );
}

export async function deleteEnvironmentVariable(projectId: string, key: string) {
  await query('DELETE FROM environment_variables WHERE project_id = $1 AND key = $2', [
    projectId,
    key,
  ]);
}
