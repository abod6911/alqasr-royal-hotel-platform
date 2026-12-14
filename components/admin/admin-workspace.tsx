"use client";

import React, { useState } from "react";
import { Building2, Code2, Lock, Palette, Sliders, Users } from "lucide-react";
import type { ManagedHotelRecord } from "@/lib/admin/hotels-registry";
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
import { HotelsRegistryPanel } from "./hotels-registry-panel";

export interface PortfolioStatsDto {
  totalHotels: number;
  activeHotels: number;
  ownersCount: number;
  roomsCount: number;
  bookingsCount: number;
}

export function AdminWorkspace({
  initialRecords,
  initialBranding,
  initialOwners,
  initialHotels,
  portfolioStats,
  locale,
}: {
  initialRecords: AdminFeatureFlagItem[];
  initialBranding: BrandingSettingsDto;
  initialOwners: HotelOwnerRow[];
  initialHotels: ManagedHotelRecord[];
  portfolioStats: PortfolioStatsDto;
  locale: Locale;
}) {
  const isAr = locale === "ar";
  const [tab, setTab] = useState<
    "hotels" | "customization" | "flags" | "integration" | "owners"
  >("hotels");

  const tabs = [
    {
      id: "hotels" as const,
      label: isAr ? "إدارة جميع الفنادق" : "All Hotels Portfolio",
      icon: Building2,
    },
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
      label: isAr ? "حسابات الملاك" : "Owner Logins",
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Private Project Owner Executive Portfolio Bar */}
      <div className="overflow-hidden rounded-3xl border border-[#E8E3DC] bg-[#121212] p-5 text-[#FAF8F5] shadow-md sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#C5A059]">
              <Lock className="h-3 w-3" />
              {isAr ? "لوحة مالك المشروع الخاصة" : "Private Project Owner Console"}
            </p>
            <h2 className="font-editorial mt-1 text-xl font-semibold sm:text-2xl">
              {isAr
                ? "التحكم الكامل بجميع الفنادق والتخصيص والربط"
                : "Master Multi-Hotel Control & Customization"}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            {
              label: isAr ? "إجمالي الفنادق" : "Total Hotels",
              value: portfolioStats.totalHotels,
            },
            {
              label: isAr ? "فنادق نشطة" : "Active Hotels",
              value: portfolioStats.activeHotels,
            },
            {
              label: isAr ? "ملاك الفنادق" : "Hotel Owners",
              value: portfolioStats.ownersCount,
            },
            {
              label: isAr ? "إجمالي الغرف" : "Total Rooms",
              value: portfolioStats.roomsCount,
            },
            {
              label: isAr ? "إجمالي الحجوزات" : "Total Bookings",
              value: portfolioStats.bookingsCount,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
            >
              <p className="text-[11px] text-[#FAF8F5]/70">{stat.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-[#C5A059]">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </div>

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

      {tab === "hotels" ? (
        <HotelsRegistryPanel initialHotels={initialHotels} locale={locale} />
      ) : null}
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
