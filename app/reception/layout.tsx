import { redirect } from "next/navigation";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getCurrentStaffUser } from "@/lib/security";
import { ReceptionHeader } from "@/components/reception/shell-header";

export const dynamic = "force-dynamic";

export default async function ReceptionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentStaffUser();
  if (!user) {
    redirect("/login?next=/reception");
  }
  if (
    user.role !== "RECEPTIONIST" &&
    user.role !== "HOTEL_OWNER" &&
    user.role !== "PLATFORM_OWNER"
  ) {
    redirect("/login?error=forbidden");
  }

  const locale = await getLocaleFromCookies();
  const t = getDictionary(locale);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#121212]">
      <ReceptionHeader
        portalTitle={t.navReception}
        fullName={user.fullName}
        role={user.role}
        locale={locale}
        navBookingsLabel={t.recNavBookings}
        navRequestsLabel={t.recNavRequests}
        signOutLabel={t.signOutButton}
      />
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}
