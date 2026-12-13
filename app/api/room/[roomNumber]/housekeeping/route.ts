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
  createHousekeepingRequest,
  createHousekeepingRequestSchema,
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
      `hk_req:${stayContext.staySessionId}:${ipAddress}`
    );

    const body = await req.json().catch(() => null);
    const parsed = createHousekeepingRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        "Invalid housekeeping request",
        parsed.error.flatten()
      );
    }

    const request = await createHousekeepingRequest({
      stayContext,
      payload: parsed.data,
      ipAddress,
    });

    emitRealtimeEvent("reception:requests", {
      type: "NEW_HOUSEKEEPING",
      targetId: request.id,
      roomNumber: stayContext.roomNumber,
      status: request.status,
    });
    emitRealtimeEvent(`room:${stayContext.roomNumber}`, {
      type: "HOUSEKEEPING_UPDATED",
      targetId: request.id,
      roomNumber: stayContext.roomNumber,
      status: request.status,
    });

    return NextResponse.json(
      {
        ok: true,
        request: {
          id: request.id,
          requestType: request.requestType,
          status: request.status,
          createdAt: request.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  }
);
