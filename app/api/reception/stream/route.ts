import {
  subscribeRealtimeChannel,
  type RealtimeEventPayload,
} from "@/lib/realtime/events";
import { requireRole, withApiErrorHandling } from "@/lib/security";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"]);

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sendEvent = (payload: RealtimeEventPayload) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      const unsubBookings = subscribeRealtimeChannel(
        "reception:bookings",
        sendEvent
      );
      const unsubRequests = subscribeRealtimeChannel(
        "reception:requests",
        sendEvent
      );

      controller.enqueue(encoder.encode(": connected\n\n"));

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          // Stream closed
        }
      }, 25_000);

      cleanup = () => {
        clearInterval(heartbeat);
        unsubBookings();
        unsubRequests();
      };

      req.signal.addEventListener("abort", () => {
        cleanup?.();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  }) as unknown as import("next/server").NextResponse;
});
