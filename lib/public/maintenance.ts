import { redirect } from "next/navigation";
import { isFeatureEnabled } from "@/lib/feature-flags";

/**
 * Redirects public visitors to `/maintenance` whenever the `maintenance_mode`
 * feature flag is enabled. Staff `/login` and `/admin` remain accessible.
 */
export async function guardPublicMaintenance(): Promise<void> {
  const inMaintenance = await isFeatureEnabled("maintenance_mode");
  if (inMaintenance) {
    redirect("/maintenance");
  }
}
