const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const HTML_TAG_RE = /<[^>]*>/g;

const SENSITIVE_KEY_FRAGMENTS = [
  "password",
  "passwordhash",
  "passcode",
  "pin",
  "accesspin",
  "token",
  "signedtoken",
  "wifipassword",
  "secret",
  "authorization",
  "cookie",
  "cvv",
  "cardnumber",
];

/**
 * Strips HTML tags and ASCII control characters and collapses extraneous outer whitespace.
 */
export function sanitizePlainText(input: string, maxLength = 500): string {
  return input
    .replace(CONTROL_CHARS_RE, "")
    .replace(HTML_TAG_RE, "")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeEmail(input: string): string {
  return sanitizePlainText(input, 254).toLowerCase();
}

export function sanitizePhone(input: string): string {
  return sanitizePlainText(input, 32).replace(/[^\d+\-\s()]/g, "").trim();
}

export function sanitizeRoomNumber(input: string): string {
  return sanitizePlainText(input, 16)
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .toUpperCase();
}

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
  return SENSITIVE_KEY_FRAGMENTS.some((frag) => normalized.includes(frag));
}

/**
 * Recursively redacts sensitive fields before writing metadata into `audit_logs`.
 */
export function redactSensitiveMetadata(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[MAX_DEPTH]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.replace(CONTROL_CHARS_RE, "").slice(0, 1000);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redactSensitiveMetadata(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSensitiveMetadata(v, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}
