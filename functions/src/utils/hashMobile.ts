import * as crypto from 'crypto';

/**
 * Normalizes a global mobile / phone number (ITU E.164 standard compliant).
 * Accepts formats like:
 * "+1 415 555 2671", "+91 98765 43210", "+44 7911 123456", "+880 1712 345678", "9876543210" (with country code)
 * Returns the normalized digits string (7 to 15 digits) or null if invalid.
 */
export function normalizeGlobalMobile(rawMobile: string, countryCode?: string): string | null {
  if (!rawMobile || typeof rawMobile !== 'string') {
    return null;
  }

  // Combine country code if provided separately
  let fullNumber = rawMobile.trim();
  if (countryCode && !fullNumber.startsWith('+') && !fullNumber.startsWith(countryCode.replace('+', ''))) {
    const cleanCode = countryCode.startsWith('+') ? countryCode : `+${countryCode}`;
    fullNumber = `${cleanCode}${fullNumber}`;
  }

  // Remove all non-digit characters
  const digits = fullNumber.replace(/\D/g, '');

  // International standard E.164: phone numbers must be between 7 and 15 digits
  if (digits.length >= 7 && digits.length <= 15) {
    return digits;
  }

  return null;
}

/**
 * Backwards compatibility alias
 */
export function normalizeIndianMobile(rawMobile: string): string | null {
  return normalizeGlobalMobile(rawMobile);
}

/**
 * Generates a deterministic SHA-256 hash of the normalized global mobile number.
 */
export function generateMobileHash(normalizedMobile: string): string {
  const pepper = 'career_level_up_identity_salt_2026';
  return crypto
    .createHash('sha256')
    .update(`${pepper}_${normalizedMobile}`)
    .digest('hex');
}
