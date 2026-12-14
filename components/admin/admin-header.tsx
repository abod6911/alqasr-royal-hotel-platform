"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ExternalLink, FileSearch, LogOut, ShieldCheck, Sliders } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { useLiveHotelSettings } from "@/lib/live-config/client";
import { LocaleSwitcher } from "@/components/public/locale-switcher";

export function AdminHeader({
  portalTitle,
  fullName,
  role,
  locale,
  navControlLabel,
  navAuditLabel,
  signOutLabel,
}: {
  portalTitle: string;
  fullName: string;
  role: string;
  locale: Locale;
  navControlLabel: string;
  navAuditLabel: string;
  signOutLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const liveHotel = useLiveHotelSettings();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  }

  const isAudit = pathname?.startsWith("/admin/audit-logs");

  return (
    <header className="sticky top-0 z-30 border-b border-[#E8E3DC] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            {liveHotel.logoUrl ? (
              <img
                src={liveHotel.logoUrl}
                alt={locale === "ar" ? liveHotel.nameAr : liveHotel.nameEn}
                className="h-9 w-9 rounded-xl border border-[#E8E3DC] object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-primary,#121212)] text-[var(--brand-accent,#C5A059)]">
                <ShieldCheck className="h-4 w-4" />
              </span>
            )}
            <div>
              <h1 className="text-sm font-semibold text-[#121212]">
                {portalTitle}
              </h1>
              <p className="text-[11px] text-[#5A5A5A]">
                {locale === "ar" ? liveHotel.nameAr : liveHotel.nameEn} · {fullName}
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <Link
              href="/admin"
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                !isAudit
                  ? "bg-[#121212] text-[#FAF8F5]"
                  : "border border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A] hover:text-[#121212]"
              }`}
            >
              <Sliders className="h-3.5 w-3.5 text-[#C5A059]" />
              <span>{navControlLabel}</span>
            </Link>

            <Link
              href="/admin/audit-logs"
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                isAudit
                  ? "bg-[#121212] text-[#FAF8F5]"
                  : "border border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A] hover:text-[#121212]"
              }`}
            >
              <FileSearch className="h-3.5 w-3.5 text-[#C5A059]" />
              <span>{navAuditLabel}</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="hidden items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#121212] hover:border-[#121212] sm:inline-flex"
          >
            <span>{locale === "ar" ? "عرض الموقع" : "View Site"}</span>
            <ExternalLink className="h-3 w-3 text-[var(--brand-accent,#C5A059)]" />
          </Link>
          <LocaleSwitcher currentLocale={locale} />
          <span className="rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#121212]">
            {role}
          </span>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] px-3.5 py-1.5 text-xs font-medium text-[#121212] hover:border-[#121212] disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{signOutLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
