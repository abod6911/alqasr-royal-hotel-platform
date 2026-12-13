import type { Booking, PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireFeatureFlag } from "@/lib/feature-flags";
import {
  AUDIT_ACTIONS,
  ConflictError,
  NotFoundError,
  ValidationError,
  writeAuditLog,
} from "@/lib/security";
import { getPaymentGatewayAdapter } from "./registry";
import type { VerifiedPaymentWebhookEvent } from "./types";

export interface WebhookProcessResult {
  alreadyProcessed: boolean;
  booking: Booking;
  event: VerifiedPaymentWebhookEvent;
}

/**
 * Cryptographically verifies an incoming payment webhook and atomically transitions
 * the booking to `PAID_ONLINE` + `CONFIRMED`.
 * This is the ONLY server path allowed to mark a booking as `PAID_ONLINE`.
 */
export async function processVerifiedPaymentWebhook(
  rawBody: string,
  headers: Headers,
  context?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<WebhookProcessResult> {
  await requireFeatureFlag("enable_online_payments");

  const adapter = getPaymentGatewayAdapter();
  let event: VerifiedPaymentWebhookEvent;
  try {
    event = await adapter.verifyWebhookSignature(rawBody, headers);
  } catch (error) {
    await writeAuditLog({
      actorRole: "PAYMENT_WEBHOOK",
      actionType: AUDIT_ACTIONS.PAYMENT_WEBHOOK_REJECTED,
      targetEntity: "webhooks",
      targetId: adapter.provider,
      metadata: {
        reason: error instanceof Error ? error.message : "SIGNATURE_INVALID",
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });
    throw error;
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM "bookings" WHERE booking_ref = ${event.bookingRef} FOR UPDATE`;

    const booking = await tx.booking.findUnique({
      where: { bookingRef: event.bookingRef },
    });
    if (!booking) {
      throw new NotFoundError(`Booking ${event.bookingRef} not found`);
    }
    if (booking.bookingStatus === "CANCELLED") {
      throw new ConflictError("Cannot mark a cancelled booking as paid");
    }

    // Idempotent replay handling for duplicate webhook delivery of the same paymentReference
    if (
      booking.paymentStatus === "PAID_ONLINE" &&
      booking.paymentReference === event.paymentReference
    ) {
      return {
        alreadyProcessed: true,
        booking,
        event,
      };
    }

    if (booking.paymentStatus !== "UNPAID") {
      throw new ConflictError(
        `Booking ${booking.bookingRef} already has payment status ${booking.paymentStatus}`
      );
    }

    const expectedAmount = Number(booking.totalAmount);
    if (Math.abs(expectedAmount - event.amount) > 0.01) {
      await writeAuditLog({
        tx,
        actorRole: "PAYMENT_WEBHOOK",
        actionType: AUDIT_ACTIONS.PAYMENT_WEBHOOK_REJECTED,
        targetEntity: "bookings",
        targetId: booking.id,
        metadata: {
          bookingRef: booking.bookingRef,
          expectedAmount,
          receivedAmount: event.amount,
          reason: "AMOUNT_MISMATCH",
        },
        ipAddress: context?.ipAddress,
        userAgent: context?.userAgent,
      });
      throw new ValidationError(
        `Payment amount mismatch: expected ${expectedAmount}, received ${event.amount}`
      );
    }

    const updatedBooking = await tx.booking.update({
      where: { id: booking.id },
      data: {
        paymentStatus: "PAID_ONLINE",
        paymentMethod: event.paymentMethod as PaymentMethod,
        paymentReference: event.paymentReference,
        paidAt: event.occurredAt,
        bookingStatus:
          booking.bookingStatus === "PENDING"
            ? "CONFIRMED"
            : booking.bookingStatus,
      },
    });

    await writeAuditLog({
      tx,
      actorRole: "PAYMENT_WEBHOOK",
      actionType: AUDIT_ACTIONS.PAYMENT_WEBHOOK_CONFIRMED,
      targetEntity: "bookings",
      targetId: booking.id,
      metadata: {
        provider: event.provider,
        eventId: event.eventId,
        bookingRef: booking.bookingRef,
        paymentMethod: event.paymentMethod,
        paymentReference: event.paymentReference,
        amount: booking.totalAmount.toString(),
        currency: event.currency,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return {
      alreadyProcessed: false,
      booking: updatedBooking,
      event,
    };
  });
}
