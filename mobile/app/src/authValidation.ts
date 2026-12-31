/**
 * Client-side authentication helpers, validators, and error sanitizers.
 * Kept pure of native dependencies so it can be thoroughly unit-tested.
 */

export const RESERVED_USERNAMES = new Set([
  'admin',
  'api',
  'betterroads',
  'google',
  'help',
  'me',
  'moderator',
  'root',
  'staff',
  'support',
]);

/** Popular disposable / throwaway email domains caught instantly on client before network call. */
export const COMMON_DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'yopmail.com',
  '10minutemail.com',
  'temp-mail.org',
  'tempmail.com',
  'trashmail.com',
  'dispostable.com',
  'sharklasers.com',
  'getairmail.com',
  'mytemp.email',
  'mohmal.com',
]);

/** Responsive design breakpoints and layout constraints for multi-device harmony. */
export const LAYOUT_CONSTRAINTS = {
  COMPACT_HEIGHT_MAX: 740,
  ONBOARDING_MAX_WIDTH: 480,
  DASHBOARD_MAX_WIDTH: 520,
} as const;

/**
 * 13 canonical Chrome DevTools device presets used for responsiveness verification:
 * Mobile, Foldables, Tablets & Desktops, Smart Displays.
 */
export const CHROME_DEVTOOLS_PROFILES = [
  { id: 'iphone-se', name: 'iPhone SE', width: 375, height: 667, category: 'mobile' },
  { id: 'iphone-16', name: 'iPhone 16', width: 393, height: 852, category: 'mobile' },
  { id: 'iphone-16-pro-max', name: 'iPhone 16 Pro Max', width: 440, height: 956, category: 'mobile' },
  { id: 'pixel-9', name: 'Pixel 9', width: 412, height: 915, category: 'mobile' },
  { id: 'pixel-9-pro', name: 'Pixel 9 Pro', width: 412, height: 915, category: 'mobile' },
  { id: 'pixel-10', name: 'Pixel 10', width: 412, height: 920, category: 'mobile' },
  { id: 'samsung-galaxy-a55', name: 'Samsung Galaxy A55', width: 440, height: 956, category: 'mobile' },
  { id: 'pixel-9-pro-fold', name: 'Pixel 9 Pro Fold', width: 892, height: 1080, category: 'foldable' },
  { id: 'galaxy-z-fold-6', name: 'Galaxy Z Fold 6', width: 904, height: 2316, category: 'foldable' },
  { id: 'ipad-mini', name: 'iPad Mini', width: 768, height: 1024, category: 'tablet' },
  { id: 'ipad-pro-13', name: 'iPad Pro 13', width: 1024, height: 1366, category: 'tablet' },
  { id: 'surface-pro-10', name: 'Surface Pro 10', width: 912, height: 1368, category: 'tablet' },
  { id: 'nest-hub-max', name: 'Nest Hub Max', width: 1280, height: 800, category: 'smart-display' },
] as const;

export function resolveDeviceLayout(width: number, height: number) {
  const isCompactHeight = height < LAYOUT_CONSTRAINTS.COMPACT_HEIGHT_MAX;
  const contentWidth = Math.min(width, LAYOUT_CONSTRAINTS.ONBOARDING_MAX_WIDTH);
  const dashboardWidth = Math.min(width, LAYOUT_CONSTRAINTS.DASHBOARD_MAX_WIDTH);
  const isTablet = width >= 768 && width <= 1024;
  const isDesktopOrDisplay = width > 1024;
  const isFoldable = width >= 500 && width <= 920 && height >= 1000;
  return {
    isCompactHeight,
    contentWidth,
    dashboardWidth,
    isTablet,
    isDesktopOrDisplay,
    isFoldable,
  };
}

/** Never show raw SQL / ORM failures, stack traces, or Google SDK developer diagnostics in the APK. */
export function sanitizeAuthError(
  message: string,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (!message || typeof message !== 'string') return fallback;
  if (
    /DEVELOPER_ERROR|react-native-google-signin|SIGN_IN_FAILED|troubleshooting/i.test(
      message,
    )
  ) {
    return 'Google Sign-In is temporarily unavailable on this build. Please continue with Email OTP or guest mode.';
  }
  return /insert into|select\s|update\s|delete\s|drop\s|truncate\s|postgres|failed query|constraint|violates|23505|drizzle|at\s.*\.\w+:\d+/i.test(
    message,
  )
    ? fallback
    : message;
}

/** Extracts the lowercased domain of an email address. */
export function extractEmailDomain(email: string): string | null {
  if (!email || typeof email !== 'string') return null;
  const at = email.lastIndexOf('@');
  if (at === -1 || at === email.length - 1) return null;
  return email.slice(at + 1).trim().toLowerCase();
}

/** Returns true if email matches known throwaway or disposable domains. */
export function isCommonDisposableEmail(email: string): boolean {
  const domain = extractEmailDomain(email);
  if (!domain) return false;
  return COMMON_DISPOSABLE_DOMAINS.has(domain);
}

/** Validates email address format before network dispatch. */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const cleaned = email.trim().toLowerCase();
  if (cleaned.length > 254 || cleaned.includes('..')) return false;
  // Standard RFC 5322 compatible email pattern
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
}

/** Validates 6-digit numeric verification OTP. */
export function isValidOtp(otp: string): boolean {
  if (!otp || typeof otp !== 'string') return false;
  return /^\d{6}$/.test(otp.trim());
}

/** Validates contributor username (3-24 lowercase letters, numbers, underscores, starting with letter). */
export function isValidUsername(username: string): { valid: boolean; error?: string } {
  if (!username || typeof username !== 'string') {
    return { valid: false, error: 'Username is required.' };
  }
  const normalized = username.trim().toLowerCase();
  if (RESERVED_USERNAMES.has(normalized)) {
    return { valid: false, error: 'That username is reserved.' };
  }
  if (normalized.length < 3 || normalized.length > 24) {
    return { valid: false, error: 'Username must be between 3 and 24 characters.' };
  }
  if (!/^[a-z][a-z0-9_]*$/.test(normalized)) {
    return {
      valid: false,
      error: 'Username must start with a letter and contain only lowercase letters, numbers, or underscores.',
    };
  }
  return { valid: true };
}

/** Calculates accurate integer age from YYYY-MM-DD string with leap-year and day precision. */
export function calculateAge(dob: string): number | null {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const [yyyy, mm, dd] = dob.split('-').map(Number);
  if (!yyyy || !mm || !dd) return null;
  const now = new Date();
  let age = now.getFullYear() - yyyy;
  if (now.getMonth() < mm - 1 || (now.getMonth() === mm - 1 && now.getDate() < dd)) {
    age--;
  }
  return age;
}

/** Validates YYYY-MM-DD Date of Birth format and minimum age. */
export function isValidDateOfBirth(dob: string, minAge = 12): { valid: boolean; error?: string } {
  if (!dob || typeof dob !== 'string') {
    return { valid: false, error: 'Date of birth is required.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    return { valid: false, error: 'Date of birth must be YYYY-MM-DD.' };
  }
  const [yyyy, mm, dd] = dob.split('-').map(Number);
  if (!yyyy || !mm || !dd || mm < 1 || mm > 12 || dd < 1 || dd > 31) {
    return { valid: false, error: 'Invalid calendar date.' };
  }
  const dateObj = new Date(yyyy, mm - 1, dd);
  if (
    dateObj.getFullYear() !== yyyy ||
    dateObj.getMonth() !== mm - 1 ||
    dateObj.getDate() !== dd
  ) {
    return { valid: false, error: 'Invalid calendar date.' };
  }
  const age = calculateAge(dob);
  if (age === null) return { valid: false, error: 'Invalid calendar date.' };
  if (age < minAge) {
    return { valid: false, error: `Contributor must be at least ${minAge} years old.` };
  }
  if (age > 120) {
    return { valid: false, error: 'Please enter a valid birth year.' };
  }
  return { valid: true };
}

/** Parses and strictly type-checks cached UserProfile from storage. */
export function parseCachedUserProfile(value: string | null): any | null {
  if (!value) return null;
  try {
    const user = JSON.parse(value);
    return user &&
      typeof user === 'object' &&
      Number.isInteger(user.id) &&
      typeof user.publicId === 'string' &&
      typeof user.username === 'string' &&
      typeof user.name === 'string'
      ? user
      : null;
  } catch {
    return null;
  }
}
