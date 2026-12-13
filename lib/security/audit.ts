import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { redactSensitiveMetadata, sanitizePlainText } from "./sanitize";

export const AUDIT_ACTIONS = {
  AUTH_LOGIN_SUCCESS: "AUTH_LOGIN_SUCCESS",
  AUTH_LOGIN_FAILED: "AUTH_LOGIN_FAILED",
  AUTH_LOGOUT: "AUTH_LOGOUT",
  RBAC_ACCESS_DENIED: "RBAC_ACCESS_DENIED",
  FEATURE_FLAG_UPDATED: "FEATURE_FLAG_UPDATED",
  HOTEL_SETTINGS_UPDATED: "HOTEL_SETTINGS_UPDATED",
  BOOKING_CREATED: "BOOKING_CREATED",
  BOOKING_CONFLICT_BLOCKED: "BOOKING_CONFLICT_BLOCKED",
  BOOKING_CHECKED_IN: "BOOKING_CHECKED_IN",
  BOOKING_CHECKED_OUT: "BOOKING_CHECKED_OUT",
  BOOKING_CANCELLED: "BOOKING_CANCELLED",
  PAYMENT_INITIATED: "PAYMENT_INITIATED",
  PAYMENT_INTENT_CREATED: "PAYMENT_INTENT_CREATED",
  PAYMENT_WEBHOOK_CONFIRMED: "PAYMENT_WEBHOOK_CONFIRMED",
  PAYMENT_WEBHOOK_REJECTED: "PAYMENT_WEBHOOK_REJECTED",
  PAYMENT_RECORDED_RECEPTION: "PAYMENT_RECORDED_RECEPTION",
  PAYMENT_REFUNDED: "PAYMENT_REFUNDED",
  BOOKING_LOOKUP_VERIFIED: "BOOKING_LOOKUP_VERIFIED",
  BOOKING_LOOKUP_FAILED: "BOOKING_LOOKUP_FAILED",
  PROMO_CODE_APPLIED: "PROMO_CODE_APPLIED",
  STAY_SESSION_CREATED: "STAY_SESSION_CREATED",
  STAY_SESSION_VERIFIED_PIN: "STAY_SESSION_VERIFIED_PIN",
  STAY_SESSION_PIN_FAILED: "STAY_SESSION_PIN_FAILED",
  STAY_SESSION_VERIFIED_TOKEN: "STAY_SESSION_VERIFIED_TOKEN",
  STAY_SESSION_REVOKED: "STAY_SESSION_REVOKED",
  ROOM_SERVICE_ORDER_CREATED: "ROOM_SERVICE_ORDER_CREATED",
  ROOM_SERVICE_ORDER_STATUS_UPDATED: "ROOM_SERVICE_ORDER_STATUS_UPDATED",
  HOUSEKEEPING_REQUEST_CREATED: "HOUSEKEEPING_REQUEST_CREATED",
  HOUSEKEEPING_REQUEST_STATUS_UPDATED: "HOUSEKEEPING_REQUEST_STATUS_UPDATED",
  HOTEL_OWNER_CREATED: "HOTEL_OWNER_CREATED",
  HOTEL_OWNER_UPDATED: "HOTEL_OWNER_UPDATED",
  HOTEL_OWNER_SUSPENDED: "HOTEL_OWNER_SUSPENDED",
  HOTEL_OWNER_PASSWORD_RESET: "HOTEL_OWNER_PASSWORD_RESET",
  STAFF_USER_CREATED: "STAFF_USER_CREATED",
  STAFF_USER_UPDATED: "STAFF_USER_UPDATED",
  STAFF_USER_DEACTIVATED: "STAFF_USER_DEACTIVATED",
  STAFF_PASSWORD_RESET: "STAFF_PASSWORD_RESET",
  ROOM_TYPE_CREATED: "ROOM_TYPE_CREATED",
  ROOM_TYPE_UPDATED: "ROOM_TYPE_UPDATED",
  ROOM_TYPE_DELETED: "ROOM_TYPE_DELETED",
  ROOM_CREATED: "ROOM_CREATED",
  ROOM_STATUS_UPDATED: "ROOM_STATUS_UPDATED",
  ROOM_DELETED: "ROOM_DELETED",
  MENU_CATEGORY_UPDATED: "MENU_CATEGORY_UPDATED",
  MENU_ITEM_UPDATED: "MENU_ITEM_UPDATED",
  WIFI_SETTINGS_UPDATED: "WIFI_SETTINGS_UPDATED",
  SEED_COMPLETED: "SEED_COMPLETED",
} as const;

export type AuditActionType =
  (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export interface WriteAuditLogInput {
  actorUserId?: string | null;
  actorRole: string;
  actionType: AuditActionType | string;
  targetEntity: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
  tx?: Prisma.TransactionClient;
}

/**
 * Writes an immutable audit log entry with automatic sensitive-field redaction.
 * Uses `tx` when executed inside a transaction, or falls back to `prisma`.
 */
export async function writeAuditLog(
  input: WriteAuditLogInput
): Promise<void> {
  const sanitizedMetadata = redactSensitiveMetadata(
    input.metadata ?? {}
  ) as Prisma.InputJsonValue;

  const data: Prisma.AuditLogCreateInput = {
    actorUser: input.actorUserId
      ? { connect: { id: input.actorUserId } }
      : undefined,
    actorRole: sanitizePlainText(input.actorRole, 64),
    actionType: sanitizePlainText(input.actionType, 80),
    targetEntity: sanitizePlainText(input.targetEntity, 80),
    targetId: input.targetId
      ? sanitizePlainText(input.targetId, 128)
      : null,
    metadata: sanitizedMetadata,
    ipAddress: input.ipAddress
      ? sanitizePlainText(input.ipAddress, 64)
      : null,
    userAgent: input.userAgent
      ? sanitizePlainText(input.userAgent, 256)
      : null,
  };

  try {
    const client = input.tx ?? prisma;
    await client.auditLog.create({ data });
  } catch (err) {
    // Re-throw if inside an explicit DB transaction so caller sees integrity errors;
    // otherwise log to stderr so best-effort security telemetry doesn't mask a 401/403.
    if (input.tx) {
      throw err;
    }
    console.error("[AuditLog] Failed to persist audit log entry:", err);
  }
}
