import { z } from "zod";

const DEV_FALLBACKS = {
  AUTH_SESSION_SECRET: "dev-only-auth-session-secret-minimum-32-chars-alqasr",
  ENCRYPTION_KEY: "dev-only-encryption-key-minimum-32-chars-alqasr-2026",
  STAY_TOKEN_SECRET: "dev-only-stay-token-secret-minimum-32-chars-alqasr",
  PAYMENT_WEBHOOK_SECRET: "dev-only-payment-webhook-secret-minimum-32-chars-alqasr",
} as const;

let warnedDevFallbacks = false;

function resolveSecret(
  key: keyof typeof DEV_FALLBACKS,
  minLength = 32
): string {
  const raw = process.env[key];
  if (raw && raw.trim().length >= minLength) {
    return raw.trim();
  }

  const allowEdgeKvSecrets = process.env.ALLOW_EDGE_KV_SECRETS === "1";
  if (process.env.NODE_ENV === "production" && !allowEdgeKvSecrets) {
    throw new Error(
      `[Security] Missing or weak environment variable ${key}. Must be at least ${minLength} characters in production.`
    );
  }

  if (!warnedDevFallbacks) {
    warnedDevFallbacks = true;
    console.warn(
      "[Security] Using deterministic development fallback secrets. Set AUTH_SESSION_SECRET, ENCRYPTION_KEY, and STAY_TOKEN_SECRET in .env before production."
    );
  }

  return DEV_FALLBACKS[key];
}

const optionalUrlSchema = z.string().url().optional();

export function getAuthSessionSecret(): string {
  return resolveSecret("AUTH_SESSION_SECRET", 32);
}

export function getEncryptionSecret(): string {
  return resolveSecret("ENCRYPTION_KEY", 32);
}

export function getStayTokenSecret(): string {
  return resolveSecret("STAY_TOKEN_SECRET", 32);
}

export function getPaymentWebhookSecret(): string {
  return resolveSecret("PAYMENT_WEBHOOK_SECRET", 32);
}

export type SupportedPaymentProvider = "sandbox" | "moyasar" | "stripe" | "paytabs";

export function getPaymentProvider(): SupportedPaymentProvider {
  const raw = process.env.PAYMENT_PROVIDER?.trim().toLowerCase();
  if (raw === "moyasar" || raw === "stripe" || raw === "paytabs") {
    return raw;
  }
  return "sandbox";
}

export function getPublicAppUrl(): string {
  const candidate = process.env.NEXT_PUBLIC_APP_URL;
  const parsed = optionalUrlSchema.safeParse(candidate);
  return parsed.success && parsed.data ? parsed.data : "http://localhost:3000";
}
