import crypto from "node:crypto";
import { z } from "zod";
import {
  AuthError,
  ValidationError,
  getPaymentWebhookSecret,
  getPublicAppUrl,
  timingSafeCompare,
} from "@/lib/security";
import type {
  CheckoutIntentResult,
  CreateCheckoutIntentInput,
  PaymentGatewayAdapter,
  VerifiedPaymentWebhookEvent,
} from "./types";

const MAX_WEBHOOK_AGE_SECONDS = 300; // 5-minute replay window

const sandboxWebhookPayloadSchema = z.object({
  eventId: z.string().min(4).max(128),
  eventType: z.literal("payment.succeeded"),
  bookingRef: z.string().trim().min(6).max(64),
  paymentReference: z.string().trim().min(4).max(128),
  paymentMethod: z.enum(["ONLINE_CARD", "APPLE_PAY", "MADA"]),
  amount: z.number().positive(),
  currency: z.string().trim().length(3),
  occurredAt: z.string().datetime().optional(),
});

/**
 * Generates an HMAC-SHA256 `x-payment-signature` header formatted as `t=<unix_sec>,v1=<hex>`.
 */
export function signSandboxWebhookPayload(
  rawBody: string,
  timestampSec = Math.floor(Date.now() / 1000)
): string {
  const secret = getPaymentWebhookSecret();
  const signedContent = `${timestampSec}.${rawBody}`;
  const digest = crypto
    .createHmac("sha256", secret)
    .update(signedContent, "utf8")
    .digest("hex");
  return `t=${timestampSec},v1=${digest}`;
}

function parseSignatureHeader(headerValue: string | null): {
  timestampSec: number;
  signatureHex: string;
} {
  if (!headerValue) {
    throw new AuthError("Missing x-payment-signature header");
  }
  const parts = headerValue.split(",").map((p) => p.trim());
  let timestampRaw: string | undefined;
  let sigRaw: string | undefined;
  for (const part of parts) {
    if (part.startsWith("t=")) timestampRaw = part.slice(2);
    if (part.startsWith("v1=")) sigRaw = part.slice(3);
  }
  const timestampSec = Number(timestampRaw);
  if (
    !Number.isInteger(timestampSec) ||
    timestampSec <= 0 ||
    !sigRaw ||
    !/^[0-9a-f]{64}$/i.test(sigRaw)
  ) {
    throw new AuthError("Malformed payment webhook signature header");
  }
  return { timestampSec, signatureHex: sigRaw.toLowerCase() };
}

export class SandboxPaymentAdapter implements PaymentGatewayAdapter {
  readonly provider = "sandbox" as const;

  async createCheckoutIntent(
    input: CreateCheckoutIntentInput
  ): Promise<CheckoutIntentResult> {
    const intentId = `sbx_int_${crypto.randomBytes(8).toString("hex")}`;
    const appUrl = getPublicAppUrl();
    return {
      provider: this.provider,
      intentId,
      status: "PENDING_PAYMENT",
      checkoutUrl: `${appUrl}/checkout?intent=${encodeURIComponent(intentId)}&ref=${encodeURIComponent(input.bookingRef)}`,
    };
  }

  async verifyWebhookSignature(
    rawBody: string,
    headers: Headers
  ): Promise<VerifiedPaymentWebhookEvent> {
    const sigHeader = headers.get("x-payment-signature");
    const { timestampSec, signatureHex } = parseSignatureHeader(sigHeader);

    const nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - timestampSec) > MAX_WEBHOOK_AGE_SECONDS) {
      throw new AuthError("Payment webhook timestamp expired");
    }

    const secret = getPaymentWebhookSecret();
    const expectedHex = crypto
      .createHmac("sha256", secret)
      .update(`${timestampSec}.${rawBody}`, "utf8")
      .digest("hex");

    if (!timingSafeCompare(signatureHex, expectedHex)) {
      throw new AuthError("Invalid payment webhook cryptographic signature");
    }

    let jsonBody: unknown;
    try {
      jsonBody = JSON.parse(rawBody);
    } catch {
      throw new ValidationError("Webhook payload must be valid JSON");
    }

    const parsed = sandboxWebhookPayloadSchema.safeParse(jsonBody);
    if (!parsed.success) {
      throw new ValidationError(
        "Invalid payment webhook payload",
        parsed.error.flatten()
      );
    }

    return {
      provider: this.provider,
      eventId: parsed.data.eventId,
      bookingRef: parsed.data.bookingRef.toUpperCase(),
      paymentReference: parsed.data.paymentReference,
      paymentMethod: parsed.data.paymentMethod,
      amount: parsed.data.amount,
      currency: parsed.data.currency.toUpperCase(),
      status: "PAID",
      occurredAt: parsed.data.occurredAt
        ? new Date(parsed.data.occurredAt)
        : new Date(),
    };
  }
}
