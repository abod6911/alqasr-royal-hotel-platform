import { redirect } from "next/navigation";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getCurrentStaffUser } from "@/lib/security";
import { AdminHeader } from "@/components/admin/admin-header";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentStaffUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (user.role !== "PLATFORM_OWNER") {
    redirect("/login?error=forbidden");
  }

  const locale = await getLocaleFromCookies();
  const t = getDictionary(locale);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#121212]">
      <AdminHeader
        portalTitle={t.navAdmin}
        fullName={user.fullName}
        role={user.role}
        locale={locale}
        navControlLabel={t.adminNavControl}
        navAuditLabel={t.adminNavAudit}
        signOutLabel={t.signOutButton}
      />
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}
