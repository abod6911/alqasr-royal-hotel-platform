import { NextResponse } from "next/server";
import {
  AUDIT_ACTIONS,
  clearStaffSessionCookie,
  getClientIp,
  getCurrentStaffUser,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

export const POST = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const userAgent = req.headers.get("user-agent");
  const currentUser = await getCurrentStaffUser();

  await clearStaffSessionCookie();

  if (currentUser) {
    await writeAuditLog({
      actorUserId: currentUser.id,
      actorRole: currentUser.role,
      actionType: AUDIT_ACTIONS.AUTH_LOGOUT,
      targetEntity: "users",
      targetId: currentUser.id,
      ipAddress,
      userAgent,
    });
  }

  return NextResponse.json({ ok: true });
});
