import { randomBytes, scryptSync, createHash } from 'crypto';

export function generateIdempotencyKey(
  userId: string,
  action: string,
  payload: Record<string, any>
): string {
  const data = `${userId}:${action}:${JSON.stringify(payload)}`;
  return createHash('sha256').update(data).digest('hex');
}

export function generateDeploymentId(): string {
  return `dpl_${randomBytes(12).toString('hex')}`;
}

export function generateBuildId(): string {
  return `bld_${randomBytes(12).toString('hex')}`;
}

export function generateProjectId(): string {
  return `prj_${randomBytes(12).toString('hex')}`;
}

export function generateDomainId(): string {
  return `dom_${randomBytes(12).toString('hex')}`;
}

export function generateArtifactId(): string {
  return `art_${randomBytes(12).toString('hex')}`;
}

export function generateEnvironmentVariableId(): string {
  return `env_${randomBytes(12).toString('hex')}`;
}
