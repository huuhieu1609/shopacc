import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const ENC_PREFIX = 'enc:v1:';

function getEncryptionKey(): Buffer {
  const rawKey =
    process.env.APP_ENCRYPTION_KEY ||
    process.env.DATABASE_URL ||
    'shopacc-default-dev-encryption-key-change-me';
  return crypto.createHash('sha256').update(rawKey).digest();
}

export function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function generateRandomToken(byteLength = 30): string {
  return crypto.randomBytes(byteLength).toString('hex');
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(plain: string, hashed: string): Promise<boolean> {
  if (!hashed) return false;
  // Support Laravel $2y$ bcrypt hashes seamlessly
  const normalizedHash = hashed.startsWith('$2y$') ? `$2a$${hashed.slice(4)}` : hashed;
  try {
    return await bcrypt.compare(plain, normalizedHash);
  } catch {
    return false;
  }
}

export function encryptString(plainText: string): string {
  if (!plainText) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function safeDecrypt(value: string | null | undefined): string {
  if (!value) return '';
  if (!value.startsWith(ENC_PREFIX)) {
    return value;
  }
  try {
    const payload = value.slice(ENC_PREFIX.length);
    const [ivB64, tagB64, dataB64] = payload.split(':');
    if (!ivB64 || !tagB64 || !dataB64) return value;
    const key = getEncryptionKey();
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(tagB64, 'base64');
    const data = Buffer.from(dataB64, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return value;
  }
}
