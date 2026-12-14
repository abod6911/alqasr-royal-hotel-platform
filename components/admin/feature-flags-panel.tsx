"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ToggleLeft, ToggleRight } from "lucide-react";
import {
  FEATURE_FLAG_DEFINITIONS,
  type FeatureFlagKey,
} from "@/lib/feature-flags/constants";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { useLiveSiteConfig } from "@/lib/live-config/client";

export interface AdminFeatureFlagItem {
  key: FeatureFlagKey;
  isEnabled: boolean;
  updatedAt: string;
  updatedByName: string | null;
  updatedByEmail: string | null;
}

export function FeatureFlagsPanel({
  initialRecords,
  locale,
}: {
  initialRecords: AdminFeatureFlagItem[];
  locale: Locale;
}) {
  const router = useRouter();
  const { publishLiveUpdate } = useLiveSiteConfig();
  const t = getDictionary(locale);
  const [records, setRecords] = useState<AdminFeatureFlagItem[]>(initialRecords);
  const [pendingKey, setPendingKey] = useState<FeatureFlagKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggleFlag(key: FeatureFlagKey, currentEnabled: boolean) {
    const nextValue = !currentEnabled;
    setPendingKey(key);
    setError(null);

    try {
      const res = await fetch(`/api/feature-flags/${key}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: nextValue }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        flag?: {
          key: FeatureFlagKey;
          isEnabled: boolean;
          updatedAt: string;
          updatedByName?: string | null;
          updatedByEmail?: string | null;
        };
        error?: { message?: string };
      };

      if (!res.ok || !data.ok || !data.flag) {
        setError(data.error?.message ?? "Failed to update feature flag");
        return;
      }

      setRecords((prev) =>
        prev.map((item) =>
          item.key === key
            ? {
                ...item,
                isEnabled: data.flag!.isEnabled,
                updatedAt: data.flag!.updatedAt,
                updatedByName: data.flag!.updatedByName ?? item.updatedByName,
                updatedByEmail: data.flag!.updatedByEmail ?? item.updatedByEmail,
              }
            : item
        )
      );
      publishLiveUpdate({
        flags: { [key]: data.flag.isEnabled },
      });
      router.refresh();
    } catch {
      setError("Network error while toggling feature flag");
    } finally {
      setPendingKey(null);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-editorial text-xl font-semibold text-[#121212]">
          {t.featureFlagsTitle}
        </h2>
        <p className="text-xs text-[#5A5A5A]">{t.adminFlagsSubtitle}</p>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {records.map((rec) => {
          const def = FEATURE_FLAG_DEFINITIONS[rec.key];
          const isMaintenance = rec.key === "maintenance_mode";
          const isBusy = pendingKey === rec.key;
          const updatedDate =
            rec.updatedAt && new Date(rec.updatedAt).getTime() > 0
              ? new Date(rec.updatedAt).toLocaleString(
                  locale === "ar" ? "ar-SA" : "en-US"
                )
              : "—";

          return (
            <div
              key={rec.key}
              className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 transition-colors ${
                isMaintenance && rec.isEnabled
                  ? "border-amber-400 bg-amber-50/70"
                  : "border-[#E8E3DC] bg-[#FFFFFF]"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {isMaintenance ? (
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                      ) : null}
                      <h3 className="text-sm font-semibold text-[#121212]">
                        {locale === "ar" ? def.labelAr : def.labelEn}
                      </h3>
                    </div>
                    <code className="mt-1 inline-block rounded bg-[#FAF8F5] px-1.5 py-0.5 text-[11px] text-[#5A5A5A]">
                      {rec.key}
                    </code>
                  </div>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      rec.isEnabled
                        ? isMaintenance
                          ? "border-amber-300 bg-amber-100 text-amber-900"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-100 text-slate-600"
                    }`}
                  >
                    {rec.isEnabled ? t.statusEnabled : t.statusDisabled}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-[#5A5A5A]">
                  {locale === "ar" ? def.descriptionAr : def.descriptionEn}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3DC] pt-3">
                <div className="text-[11px] text-[#5A5A5A]">
                  <span>
                    {t.adminLastModified}:{" "}
                    <span className="tabular-nums">{updatedDate}</span>
                  </span>
                  {rec.updatedByEmail ? (
                    <span className="block truncate text-[10px]">
                      {rec.updatedByName ?? rec.updatedByEmail}
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void toggleFlag(rec.key, rec.isEnabled)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                    rec.isEnabled
                      ? "border border-[#E8E3DC] bg-[#FAF8F5] text-[#121212] hover:border-[#121212]"
                      : "bg-[#121212] text-[#FAF8F5] hover:bg-[#2A2A2A]"
                  }`}
                >
                  {rec.isEnabled ? (
                    <ToggleRight className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <ToggleLeft className="h-4 w-4 text-[#C5A059]" />
                  )}
                  <span>
                    {rec.isEnabled ? t.statusDisabled : t.statusEnabled}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
