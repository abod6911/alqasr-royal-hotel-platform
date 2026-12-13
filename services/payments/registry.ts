import { getPaymentProvider, type SupportedPaymentProvider } from "@/lib/security";
import { SandboxPaymentAdapter } from "./sandbox.adapter";
import type { PaymentGatewayAdapter } from "./types";

class UnconfiguredGatewayAdapter implements PaymentGatewayAdapter {
  constructor(readonly provider: SupportedPaymentProvider) {}

  async createCheckoutIntent(): Promise<never> {
    throw new Error(
      `Payment provider '${this.provider}' requires live API keys configured in environment variables.`
    );
  }

  async verifyWebhookSignature(): Promise<never> {
    throw new Error(
      `Webhook verification for '${this.provider}' requires live provider webhook secret.`
    );
  }
}

const sandboxAdapter = new SandboxPaymentAdapter();

export function getPaymentGatewayAdapter(
  providerOverride?: SupportedPaymentProvider
): PaymentGatewayAdapter {
  const provider = providerOverride ?? getPaymentProvider();
  switch (provider) {
    case "sandbox":
      return sandboxAdapter;
    case "moyasar":
    case "stripe":
    case "paytabs":
      return new UnconfiguredGatewayAdapter(provider);
  }
}
