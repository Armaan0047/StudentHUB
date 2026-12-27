export const ALLOWED_EMAIL_DOMAIN = "poornima.org";

const STRICT_POORNIMA_EMAIL_REGEX = /^[^\s@]+@poornima\.org$/i;

/**
 * Normalizes an email address for consistent comparison and storage.
 */
export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

/**
 * Strictly validates that an email address belongs to the institutional
 * `@poornima.org` domain. Rejects subdomains (e.g. `user@sub.poornima.org`),
 * lookalike domains (e.g. `user@notpoornima.org`, `user@poornima.org.evil.com`),
 * multiple `@` signs, and whitespace.
 */
export function isAllowedCollegeEmail(
  email: string | null | undefined,
): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized || normalized.length > 254) {
    return false;
  }

  const parts = normalized.split("@");
  if (parts.length !== 2) {
    return false;
  }

  const [localPart, domainPart] = parts;
  if (!localPart || !domainPart) {
    return false;
  }

  if (localPart.startsWith(".") || localPart.endsWith(".") || localPart.includes("..")) {
    return false;
  }

  return (
    domainPart === ALLOWED_EMAIL_DOMAIN &&
    STRICT_POORNIMA_EMAIL_REGEX.test(normalized)
  );
}
