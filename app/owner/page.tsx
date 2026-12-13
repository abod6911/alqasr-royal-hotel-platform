import { getLocaleFromCookies } from "@/lib/i18n/config";
import { requireRole } from "@/lib/security";
import { OwnerAnalyticsDashboard } from "@/components/owner/analytics-dashboard";

export const dynamic = "force-dynamic";

export default async function OwnerOverviewPage() {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"]);
  const locale = await getLocaleFromCookies();
  return <OwnerAnalyticsDashboard locale={locale} />;
}
