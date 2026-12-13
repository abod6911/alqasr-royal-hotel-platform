import assert from "node:assert/strict";
import { getDirection } from "../lib/i18n/config";
import { formatCurrency, getDictionary } from "../lib/i18n/dictionaries";
import {
  createBookingAccessToken,
  verifyBookingAccessToken,
} from "../lib/security/tokens";
import {
  SandboxPaymentAdapter,
  signSandboxWebhookPayload,
} from "../services/payments/sandbox.adapter";
import {
  calculateNightsCount,
  computeStayPriceBreakdown,
} from "../services/pricing.service";

async function runPhase2Verification() {
  console.log("Running Phase 2 Public Booking, Pricing & Webhook Checks...");

  // 1. Authoritative Server-Side Pricing Engine
  const nights = calculateNightsCount("2026-12-20", "2026-12-23");
  assert.equal(nights, 3);

  const baseBreakdown = computeStayPriceBreakdown({
    nightlyRate: 1000,
    nights: 3,
    promoEnabled: true,
  });
  // 3000 + 5% (150) = 3150; 15% VAT on 3150 = 472.50 -> 3622.50
  assert.equal(baseBreakdown.roomSubtotal, 3000);
  assert.equal(baseBreakdown.municipalityFee, 150);
  assert.equal(baseBreakdown.vatAmount, 472.5);
  assert.equal(baseBreakdown.totalAmount, 3622.5);

  const promoAlqasr = computeStayPriceBreakdown({
    nightlyRate: 1000,
    nights: 3,
    promoCode: "alqasr10",
    promoEnabled: true,
  });
  // 3000 - 10% (300) = 2700; 5% (135) => 2835; 15% VAT = 425.25 -> 3260.25
  assert.equal(promoAlqasr.promoCode, "ALQASR10");
  assert.equal(promoAlqasr.discountAmount, 300);
  assert.equal(promoAlqasr.discountedSubtotal, 2700);
  assert.equal(promoAlqasr.municipalityFee, 135);
  assert.equal(promoAlqasr.vatAmount, 425.25);
  assert.equal(promoAlqasr.totalAmount, 3260.25);

  const promoWelcome = computeStayPriceBreakdown({
    nightlyRate: 1000,
    nights: 2,
    promoCode: "WELCOME200",
    promoEnabled: true,
  });
  assert.equal(promoWelcome.discountAmount, 200);
  assert.equal(promoWelcome.discountedSubtotal, 1800);

  // Promo disabled enforcement
  assert.throws(() =>
    computeStayPriceBreakdown({
      nightlyRate: 1000,
      nights: 3,
      promoCode: "ALQASR10",
      promoEnabled: false,
    })
  );

  // Invalid promo rejection
  assert.throws(() =>
    computeStayPriceBreakdown({
      nightlyRate: 1000,
      nights: 3,
      promoCode: "FAKE99",
      promoEnabled: true,
    })
  );

  // 2. Booking Confirmation Access Token (Privacy Gate)
  const bookingToken = createBookingAccessToken({
    bookingId: "00000000-0000-4000-8000-000000001001",
    bookingRef: "QSR-2026-1001",
  });
  const verifiedBooking = verifyBookingAccessToken(bookingToken, "QSR-2026-1001");
  assert.ok(verifiedBooking !== null && verifiedBooking.ref === "QSR-2026-1001");
  assert.equal(verifyBookingAccessToken(bookingToken, "QSR-2026-9999"), null);
  assert.equal(
    verifyBookingAccessToken(`${bookingToken.slice(0, -3)}XYZ`, "QSR-2026-1001"),
    null
  );

  // 3. Sandbox Payment Gateway Intent + Cryptographic Webhook Verification
  const adapter = new SandboxPaymentAdapter();
  const intent = await adapter.createCheckoutIntent({
    bookingId: "00000000-0000-4000-8000-000000001002",
    bookingRef: "QSR-2026-1002",
    amount: 3622.5,
    currency: "SAR",
    paymentMethod: "MADA",
    guestEmail: "guest@example.sa",
    guestFullName: "Test Guest",
  });
  assert.ok(intent.intentId.startsWith("sbx_int_"));
  assert.equal(intent.status, "PENDING_PAYMENT");

  const validPayload = JSON.stringify({
    eventId: "sbx_evt_001",
    eventType: "payment.succeeded",
    bookingRef: "QSR-2026-1002",
    paymentReference: "SBX-PAY-1234",
    paymentMethod: "MADA",
    amount: 3622.5,
    currency: "SAR",
    occurredAt: new Date().toISOString(),
  });
  const validSig = signSandboxWebhookPayload(validPayload);
  const verifiedEvent = await adapter.verifyWebhookSignature(
    validPayload,
    new Headers({ "x-payment-signature": validSig })
  );
  assert.equal(verifiedEvent.bookingRef, "QSR-2026-1002");
  assert.equal(verifiedEvent.amount, 3622.5);
  assert.equal(verifiedEvent.status, "PAID");

  // Reject tampered amount
  const tamperedPayload = validPayload.replace("3622.5", "1.0");
  await assert.rejects(() =>
    adapter.verifyWebhookSignature(
      tamperedPayload,
      new Headers({ "x-payment-signature": validSig })
    )
  );

  // Reject expired timestamp (> 5 minutes old)
  const staleTs = Math.floor(Date.now() / 1000) - 600;
  const staleSig = signSandboxWebhookPayload(validPayload, staleTs);
  await assert.rejects(() =>
    adapter.verifyWebhookSignature(
      validPayload,
      new Headers({ "x-payment-signature": staleSig })
    )
  );

  // 4. Bilingual RTL/LTR Dictionary Parity & Formatting
  const ar = getDictionary("ar");
  const en = getDictionary("en");
  assert.equal(getDirection("ar"), "rtl");
  assert.equal(getDirection("en"), "ltr");
  assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());
  assert.ok(formatCurrency(1250, "SAR", "en").includes("1,250.00"));
  assert.ok(formatCurrency(1250, "SAR", "ar").includes("SAR"));

  console.log("All Phase 2 pricing, security, bilingual, and webhook checks PASSED.");
}

runPhase2Verification().catch((err) => {
  console.error("Phase 2 verification FAILED:", err);
  process.exit(1);
});
