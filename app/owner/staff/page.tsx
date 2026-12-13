import { prisma } from "@/lib/db/prisma";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { requireRole } from "@/lib/security";
import {
  StaffManager,
  type StaffMemberDto,
} from "@/components/owner/staff-manager";

export const dynamic = "force-dynamic";

export default async function OwnerStaffPage() {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"]);

  const [locale, staff] = await Promise.all([
    getLocaleFromCookies(),
    prisma.user
      .findMany({
        where: { role: "RECEPTIONIST" },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
      })
      .catch(() => []),
  ]);

  const dtos: StaffMemberDto[] = staff.map((s) => ({
    id: s.id,
    fullName: s.fullName,
    email: s.email,
    phone: s.phone,
    role: s.role,
    isActive: s.isActive,
    lastLoginAt: s.lastLoginAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
  }));

  return <StaffManager initialStaff={dtos} locale={locale} />;
}
