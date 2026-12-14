import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { setFeatureFlag } from "@/lib/feature-flags";
import {
  ValidationError,
  getClientIp,
  requireRole,
  withApiErrorHandling,
} from "@/lib/security";

const patchFlagSchema = z.object({
  isEnabled: z.boolean(),
});

export const PATCH = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ key: string }> }
  ) => {
    const ipAddress = getClientIp(req);
    const userAgent = req.headers.get("user-agent");
    const { key } = await context.params;

    const actor = await requireRole(["PLATFORM_OWNER"], {
      targetEntity: "feature_flags",
      targetId: key,
      ipAddress,
      userAgent,
    });

    const body = await req.json().catch(() => null);
    const parsed = patchFlagSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Body must contain { isEnabled: boolean }");
    }

    const updated = await setFeatureFlag(key, parsed.data.isEnabled, actor, {
      ipAddress,
      userAgent,
    });

    try {
      revalidatePath("/", "layout");
    } catch {
      // Safe outside Next request cache
    }

    return NextResponse.json({
      ok: true,
      flag: updated,
    });
  }
);
