import { randomBytes } from 'crypto';

/**
 * Generate a secure Laravel APP_KEY (base64 encoded 32-byte key)
 * Format: base64:xxxxxxxxxxxxx
 */
export function generateAppKey(): string {
  const key = randomBytes(32).toString('base64');
  return `base64:${key}`;
}

/**
 * Generate a secure random password
 * @param length Password length (default: 24)
 * Uses only alphanumeric characters to avoid shell/Docker/MySQL escaping issues
 */
export function generatePassword(length: number = 24): string {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = randomBytes(length);
  let password = '';

  for (let i = 0; i < length; i++) {
    password += charset[bytes[i] % charset.length];
  }

  return password;
}

/**
 * Generate a secure API key (64-character hex string, matching DreamFactory format)
 */
export function generateApiKey(): string {
  return randomBytes(32).toString('hex');
}

/**
 * Validate password strength
 * @param password Password to validate
 * @returns true if password meets requirements
 */
export function validatePassword(password: string): boolean {
  // Minimum 16 characters (DreamFactory requirement)
  if (password.length < 16) {
    return false;
  }

  return true;
}

/**
 * Generate all security credentials for a DreamFactory setup
 */
export function generateAllCredentials() {
  return {
    appKey: generateAppKey(),
    postgresPassword: generatePassword(24),
  };
}
