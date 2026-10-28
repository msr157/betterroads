import { createHash, timingSafeEqual } from 'node:crypto';

export function hashInstallSecret(deviceUuid: string, secret: string): string {
  return createHash('sha256')
    .update(`betterroads_install_secret_v1:${deviceUuid}:${secret}`)
    .digest('hex');
}

export function installSecretsMatch(storedHash: string | null | undefined, candidateHash: string): boolean {
  if (!storedHash) return false;
  try {
    const a = Buffer.from(storedHash, 'hex');
    const b = Buffer.from(candidateHash, 'hex');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
