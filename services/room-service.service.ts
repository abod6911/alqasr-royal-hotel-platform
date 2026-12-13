import {
  Prisma,
  type HousekeepingRequest,
  type HousekeepingRequestStatus,
  type HousekeepingRequestType,
  type RoomServiceOrder,
  type RoomServiceOrderStatus,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  assertNotInMaintenance,
  requireFeatureFlag,
} from "@/lib/feature-flags";
import {
  AUDIT_ACTIONS,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  generateOrderNumber,
  hasPermission,
  sanitizePlainText,
  writeAuditLog,
  type ActiveStayContext,
  type AuthenticatedStaffUser,
} from "@/lib/security";

export const createRoomServiceOrderSchema = z.object({
  notes: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1)
    .max(25),
});

export const createHousekeepingRequestSchema = z.object({
  requestType: z.enum(["CLEANING", "TOWELS", "AMENITIES", "MAINTENANCE"]),
  notes: z.string().trim().max(500).optional(),
});

export async function getRoomServiceMenu() {
  await assertNotInMaintenance();
  await requireFeatureFlag("enable_room_service");

  return prisma.roomServiceCategory.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    include: {
      items: {
        where: { isAvailable: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
}

/**
 * Places a room service order for an authenticated stay session.
 * Authoritative prices and names are always fetched from `room_service_items` on the server.
 */
export async function createRoomServiceOrder(input: {
  stayContext: ActiveStayContext;
  payload: z.infer<typeof createRoomServiceOrderSchema>;
  ipAddress?: string | null;
}): Promise<RoomServiceOrder> {
  await assertNotInMaintenance();
  await requireFeatureFlag("enable_room_service");

  const parsed = createRoomServiceOrderSchema.safeParse(input.payload);
  if (!parsed.success) {
    throw new ValidationError("Invalid room service order", parsed.error.flatten());
  }

  const requestedIds = parsed.data.items.map((i) => i.menuItemId);
  const menuItems = await prisma.roomServiceItem.findMany({
    where: {
      id: { in: requestedIds },
      isAvailable: true,
    },
  });

  const menuById = new Map(menuItems.map((m) => [m.id, m]));
  let totalAmount = new Prisma.Decimal(0);

  const lineItems = parsed.data.items.map((entry) => {
    const menu = menuById.get(entry.menuItemId);
    if (!menu) {
      throw new ValidationError(
        `Menu item ${entry.menuItemId} is unavailable or does not exist`
      );
    }
    const unitPrice = new Prisma.Decimal(menu.price);
    const lineTotal = unitPrice.mul(entry.quantity);
    totalAmount = totalAmount.add(lineTotal);
    return {
      menuItemId: menu.id,
      itemNameAr: menu.nameAr,
      itemNameEn: menu.nameEn,
      unitPrice,
      quantity: entry.quantity,
      lineTotal,
    };
  });

  const notes = parsed.data.notes
    ? sanitizePlainText(parsed.data.notes, 500)
    : null;

  return prisma.$transaction(async (tx) => {
    const order = await tx.roomServiceOrder.create({
      data: {
        orderNumber: generateOrderNumber(),
        staySessionId: input.stayContext.staySessionId,
        roomId: input.stayContext.roomId,
        status: "PENDING",
        notes,
        totalAmount,
        items: {
          create: lineItems,
        },
      },
    });

    await writeAuditLog({
      tx,
      actorRole: "GUEST_SESSION",
      actionType: AUDIT_ACTIONS.ROOM_SERVICE_ORDER_CREATED,
      targetEntity: "room_service_orders",
      targetId: order.id,
      metadata: {
        orderNumber: order.orderNumber,
        roomNumber: input.stayContext.roomNumber,
        totalAmount: order.totalAmount.toString(),
        itemCount: lineItems.length,
      },
      ipAddress: input.ipAddress,
    });

    return order;
  });
}

export async function updateRoomServiceOrderStatus(input: {
  orderId: string;
  status: RoomServiceOrderStatus;
  actor: AuthenticatedStaffUser;
  ipAddress?: string | null;
}): Promise<RoomServiceOrder> {
  if (!hasPermission(input.actor.role, "room_service:update_status")) {
    throw new ForbiddenError("Actor cannot update room service orders");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.roomServiceOrder.findUnique({
      where: { id: input.orderId },
    });
    if (!existing) {
      throw new NotFoundError("Room service order not found");
    }
    if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
      throw new ConflictError(
        `Order ${existing.orderNumber} is already ${existing.status}`
      );
    }

    const updated = await tx.roomServiceOrder.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        handledByUserId: input.actor.id,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: input.actor.id,
      actorRole: input.actor.role,
      actionType: AUDIT_ACTIONS.ROOM_SERVICE_ORDER_STATUS_UPDATED,
      targetEntity: "room_service_orders",
      targetId: existing.id,
      metadata: {
        orderNumber: existing.orderNumber,
        previousStatus: existing.status,
        newStatus: input.status,
      },
      ipAddress: input.ipAddress,
    });

    return updated;
  });
}

export async function createHousekeepingRequest(input: {
  stayContext: ActiveStayContext;
  payload: z.infer<typeof createHousekeepingRequestSchema>;
  ipAddress?: string | null;
}): Promise<HousekeepingRequest> {
  await assertNotInMaintenance();
  await requireFeatureFlag("enable_housekeeping_requests");

  const parsed = createHousekeepingRequestSchema.safeParse(input.payload);
  if (!parsed.success) {
    throw new ValidationError(
      "Invalid housekeeping request",
      parsed.error.flatten()
    );
  }

  const notes = parsed.data.notes
    ? sanitizePlainText(parsed.data.notes, 500)
    : null;

  return prisma.$transaction(async (tx) => {
    const request = await tx.housekeepingRequest.create({
      data: {
        staySessionId: input.stayContext.staySessionId,
        roomId: input.stayContext.roomId,
        requestType: parsed.data.requestType as HousekeepingRequestType,
        notes,
        status: "PENDING",
      },
    });

    await writeAuditLog({
      tx,
      actorRole: "GUEST_SESSION",
      actionType: AUDIT_ACTIONS.HOUSEKEEPING_REQUEST_CREATED,
      targetEntity: "housekeeping_requests",
      targetId: request.id,
      metadata: {
        roomNumber: input.stayContext.roomNumber,
        requestType: request.requestType,
      },
      ipAddress: input.ipAddress,
    });

    return request;
  });
}

export async function updateHousekeepingRequestStatus(input: {
  requestId: string;
  status: HousekeepingRequestStatus;
  actor: AuthenticatedStaffUser;
  ipAddress?: string | null;
}): Promise<HousekeepingRequest> {
  if (!hasPermission(input.actor.role, "housekeeping:update_status")) {
    throw new ForbiddenError("Actor cannot update housekeeping requests");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.housekeepingRequest.findUnique({
      where: { id: input.requestId },
    });
    if (!existing) {
      throw new NotFoundError("Housekeeping request not found");
    }

    const updated = await tx.housekeepingRequest.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        handledByUserId: input.actor.id,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: input.actor.id,
      actorRole: input.actor.role,
      actionType: AUDIT_ACTIONS.HOUSEKEEPING_REQUEST_STATUS_UPDATED,
      targetEntity: "housekeeping_requests",
      targetId: existing.id,
      metadata: {
        previousStatus: existing.status,
        newStatus: input.status,
      },
      ipAddress: input.ipAddress,
    });

    return updated;
  });
}
