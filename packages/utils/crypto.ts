import crypto from 'crypto';

const ENCRYPTION_ALGORITHM = 'aes-256-gcm';
const MASTER_KEY = process.env.MASTER_KEY || 'default-dev-key-change-in-production';

// Derive a 32-byte key from master key
function deriveKey(): Buffer {
  return crypto.scryptSync(MASTER_KEY, 'salt', 32);
}

export function encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ENCRYPTION_ALGORITHM, deriveKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

export function decrypt(ciphertext: string): string {
  const buffer = Buffer.from(ciphertext, 'base64');
  const iv = buffer.subarray(0, 16);
  const authTag = buffer.subarray(16, 32);
  const encrypted = buffer.subarray(32);
  const decipher = crypto.createDecipheriv(ENCRYPTION_ALGORITHM, deriveKey(), iv);
  decipher.setAuthTag(authTag);
  return decipher.update(encrypted) + decipher.final('utf8');
}

export function hash(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function generateId(): string {
  return crypto.randomBytes(16).toString('hex');
}
