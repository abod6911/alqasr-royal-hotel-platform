"use client";

import React, { useState } from "react";
import { Code2, Palette, Sliders, Users } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import {
  BrandingPanel,
  type BrandingSettingsDto,
} from "./branding-panel";
import { CustomSiteIntegrationPanel } from "./custom-site-integration";
import {
  FeatureFlagsPanel,
  type AdminFeatureFlagItem,
} from "./feature-flags-panel";
import {
  HotelOwnersPanel,
  type HotelOwnerRow,
} from "./hotel-owners-panel";

export function AdminWorkspace({
  initialRecords,
  initialBranding,
  initialOwners,
  locale,
}: {
  initialRecords: AdminFeatureFlagItem[];
  initialBranding: BrandingSettingsDto;
  initialOwners: HotelOwnerRow[];
  locale: Locale;
}) {
  const isAr = locale === "ar";
  const [tab, setTab] = useState<
    "customization" | "flags" | "integration" | "owners"
  >("customization");

  const tabs = [
    {
      id: "customization" as const,
      label: isAr ? "التخصيص والفيديو والمظهر" : "Branding, Video & Style",
      icon: Palette,
    },
    {
      id: "flags" as const,
      label: isAr ? "مفاتيح الميزات (360° والفيديو)" : "Feature Flags & 360°",
      icon: Sliders,
    },
    {
      id: "integration" as const,
      label: isAr ? "ربط موقع مخصص (Prompt)" : "Custom Site API & Prompt",
      icon: Code2,
    },
    {
      id: "owners" as const,
      label: isAr ? "ملاك الفنادق" : "Hotel Owners",
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex gap-2 overflow-x-auto rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-all active:scale-[0.98] ${
                active
                  ? "bg-[var(--brand-primary,#121212)] text-[var(--brand-primary-fg,#FAF8F5)] shadow-sm"
                  : "text-[#5A5A5A] hover:bg-[#FAF8F5] hover:text-[#121212]"
              }`}
            >
              <Icon className="h-4 w-4 text-[var(--brand-accent,#C5A059)]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "customization" ? (
        <BrandingPanel initialBranding={initialBranding} locale={locale} />
      ) : null}
      {tab === "flags" ? (
        <FeatureFlagsPanel initialRecords={initialRecords} locale={locale} />
      ) : null}
      {tab === "integration" ? (
        <CustomSiteIntegrationPanel locale={locale} />
      ) : null}
      {tab === "owners" ? (
        <HotelOwnersPanel initialOwners={initialOwners} locale={locale} />
      ) : null}
    </div>
  );
}
