import { NextResponse } from "next/server";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import {
  ValidationError,
  apiMutationRateLimiter,
  enforceRateLimit,
  getClientIp,
  requireActiveStaySession,
  withApiErrorHandling,
} from "@/lib/security";
import {
  createRoomServiceOrder,
  createRoomServiceOrderSchema,
} from "@/services/room-service.service";

export const POST = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ roomNumber: string }> }
  ) => {
    const { roomNumber } = await context.params;
    const ipAddress = getClientIp(req);
    const stayContext = await requireActiveStaySession(roomNumber);

    await enforceRateLimit(
      apiMutationRateLimiter,
      `rs_order:${stayContext.staySessionId}:${ipAddress}`
    );

    const body = await req.json().catch(() => null);
    const parsed = createRoomServiceOrderSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid room service order", parsed.error.flatten());
    }

    const order = await createRoomServiceOrder({
      stayContext,
      payload: parsed.data,
      ipAddress,
    });

    emitRealtimeEvent("reception:requests", {
      type: "NEW_ORDER",
      targetId: order.id,
      roomNumber: stayContext.roomNumber,
      status: order.status,
    });
    emitRealtimeEvent(`room:${stayContext.roomNumber}`, {
      type: "ORDER_UPDATED",
      targetId: order.id,
      roomNumber: stayContext.roomNumber,
      status: order.status,
    });

    return NextResponse.json(
      {
        ok: true,
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          totalAmount: order.totalAmount.toString(),
          createdAt: order.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  }
);
