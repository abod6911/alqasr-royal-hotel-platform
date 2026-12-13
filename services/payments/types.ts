import type { PaymentMethod } from "@prisma/client";
import type { SupportedPaymentProvider } from "@/lib/security";

export type OnlinePaymentMethod = Extract<
  PaymentMethod,
  "ONLINE_CARD" | "APPLE_PAY" | "MADA"
>;

export interface CreateCheckoutIntentInput {
  bookingId: string;
  bookingRef: string;
  amount: number;
  currency: string;
  paymentMethod: OnlinePaymentMethod;
  guestEmail: string;
  guestFullName: string;
}

export interface CheckoutIntentResult {
  provider: SupportedPaymentProvider;
  intentId: string;
  status: "PENDING_PAYMENT";
  checkoutUrl: string | null;
}

export interface VerifiedPaymentWebhookEvent {
  provider: SupportedPaymentProvider;
  eventId: string;
  bookingRef: string;
  paymentReference: string;
  paymentMethod: OnlinePaymentMethod;
  amount: number;
  currency: string;
  status: "PAID";
  occurredAt: Date;
}

export interface PaymentGatewayAdapter {
  readonly provider: SupportedPaymentProvider;
  createCheckoutIntent(
    input: CreateCheckoutIntentInput
  ): Promise<CheckoutIntentResult>;
  verifyWebhookSignature(
    rawBody: string,
    headers: Headers
  ): Promise<VerifiedPaymentWebhookEvent>;
}
