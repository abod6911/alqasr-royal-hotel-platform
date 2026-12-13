import { getLocaleFromCookies } from "@/lib/i18n/config";
import { requireRole } from "@/lib/security";
import { AuditLogsViewer } from "@/components/admin/audit-logs-viewer";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  await requireRole(["PLATFORM_OWNER"]);
  const locale = await getLocaleFromCookies();
  return <AuditLogsViewer locale={locale} />;
}
