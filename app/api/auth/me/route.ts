import { NextResponse } from "next/server";
import {
  getPermissionsForRole,
  requireAuth,
  withApiErrorHandling,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(async () => {
  const user = await requireAuth();
  return NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      permissions: getPermissionsForRole(user.role),
    },
  });
});
