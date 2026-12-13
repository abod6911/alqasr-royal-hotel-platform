import { redirect } from "next/navigation";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getCurrentStaffUser } from "@/lib/security";
import { OwnerHeader } from "@/components/owner/owner-header";

export const dynamic = "force-dynamic";

export default async function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentStaffUser();
  if (!user) {
    redirect("/login?next=/owner");
  }
  if (user.role !== "HOTEL_OWNER" && user.role !== "PLATFORM_OWNER") {
    redirect("/login?error=forbidden");
  }

  const locale = await getLocaleFromCookies();
  const t = getDictionary(locale);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#121212]">
      <OwnerHeader
        portalTitle={t.navOwner}
        fullName={user.fullName}
        role={user.role}
        locale={locale}
        labels={{
          overview: t.ownerNavOverview,
          rooms: t.ownerNavRooms,
          services: t.ownerNavServices,
          staff: t.ownerNavStaff,
          signOut: t.signOutButton,
        }}
      />
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}
