import type { DirectBooking } from "../../types/hotel";

export type PaymentGatewayProvider = DirectBooking["paymentProvider"];

export interface PaymentGatewayOption {
  id: PaymentGatewayProvider;
  labelAr: string;
  labelEn: string;
  instantCapture: boolean;
}

export const PAYMENT_GATEWAYS: PaymentGatewayOption[] = [
  {
    id: "moyasar",
    labelAr: "مدى / Apple Pay / بطاقة (Moyasar)",
    labelEn: "Mada / Apple Pay / Card (Moyasar)",
    instantCapture: true,
  },
  {
    id: "hyperpay",
    labelAr: "الدفع الإلكتروني (HyperPay)",
    labelEn: "Online Checkout (HyperPay)",
    instantCapture: true,
  },
  {
    id: "tap",
    labelAr: "بطاقة ائتمانية (Tap Payments)",
    labelEn: "Credit Card (Tap Payments)",
    instantCapture: true,
  },
  {
    id: "stripe",
    labelAr: "بطاقة دولية (Stripe)",
    labelEn: "International Card (Stripe)",
    instantCapture: true,
  },
  {
    id: "pay_at_hotel",
    labelAr: "الدفع عند الوصول في الاستقبال",
    labelEn: "Pay at Hotel Reception",
    instantCapture: false,
  },
];

/**
 * Modular Payment Hook ready to swap with Moyasar/HyperPay/Tap/Stripe checkout session API.
 * Strictly disabled outside DEV mode until a signed server-side Payment Webhook is wired.
 */
export async function processModularPayment(
  provider: PaymentGatewayProvider,
  amount: number
): Promise<{ status: "paid" | "pending_payment"; transactionRef: string }> {
  const isDev = Boolean(
    typeof import.meta !== "undefined" &&
      (import.meta as { env?: { DEV?: boolean } }).env?.DEV
  );
  if (!isDev) {
    throw new Error(
      "PAYMENT_GATEWAY_NOT_CONFIGURED: Verified server webhook required in production"
    );
  }

  const meta = PAYMENT_GATEWAYS.find((g) => g.id === provider);
  return {
    status: meta?.instantCapture ? "paid" : "pending_payment",
    transactionRef: `TXN-${provider.toUpperCase()}-${Math.round(amount)}-${Date.now()
      .toString()
      .slice(-4)}`,
  };
}
