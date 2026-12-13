import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  getClientIp,
  requireRole,
  sanitizePlainText,
  withApiErrorHandling,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["PLATFORM_OWNER"], {
    targetEntity: "audit_logs",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const url = new URL(req.url);
  const q = sanitizePlainText(url.searchParams.get("q") ?? "", 80);
  const role = sanitizePlainText(url.searchParams.get("role") ?? "", 40);
  const action = sanitizePlainText(url.searchParams.get("action") ?? "", 80);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const limitParam = Number(url.searchParams.get("limit") ?? "60");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(Math.trunc(limitParam), 1), 200)
    : 60;

  const whereClauses: Prisma.AuditLogWhereInput[] = [];

  if (q) {
    whereClauses.push({
      OR: [
        { actionType: { contains: q, mode: "insensitive" } },
        { targetEntity: { contains: q, mode: "insensitive" } },
        { targetId: { contains: q, mode: "insensitive" } },
        { actorRole: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (role && role !== "ALL") {
    whereClauses.push({ actorRole: role });
  }
  if (action && action !== "ALL") {
    whereClauses.push({ actionType: action });
  }
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
    whereClauses.push({
      createdAt: { gte: new Date(`${from}T00:00:00.000Z`) },
    });
  }
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    whereClauses.push({
      createdAt: { lte: new Date(`${to}T23:59:59.999Z`) },
    });
  }

  const logs = await prisma.auditLog.findMany({
    where: whereClauses.length > 0 ? { AND: whereClauses } : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      actorUserId: true,
      actorRole: true,
      actionType: true,
      targetEntity: true,
      targetId: true,
      metadata: true,
      ipAddress: true,
      createdAt: true,
      actorUser: {
        select: { fullName: true, email: true },
      },
    },
  });

  return NextResponse.json({
    ok: true,
    logs: logs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  });
});
