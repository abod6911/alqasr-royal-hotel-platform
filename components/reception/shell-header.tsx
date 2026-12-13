"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BellRing, CalendarCheck2, LogOut, ShieldCheck } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { LocaleSwitcher } from "@/components/public/locale-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function StaffPortalHeader({
  portalTitle,
  fullName,
  role,
  signOutLabel,
}: {
  portalTitle: string;
  fullName: string;
  role: string;
  signOutLabel: string;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 text-amber-600" />
          <div>
            <h1 className="text-base font-semibold text-slate-900">
              {portalTitle}
            </h1>
            <p className="text-xs text-slate-500">{fullName}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Badge tone="warning">{role}</Badge>
          <Button
            variant="outline"
            size="sm"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            {signOutLabel}
          </Button>
        </div>
      </div>
    </header>
  );
}

export function ReceptionHeader({
  portalTitle,
  fullName,
  role,
  locale,
  navBookingsLabel,
  navRequestsLabel,
  signOutLabel,
}: {
  portalTitle: string;
  fullName: string;
  role: string;
  locale: Locale;
  navBookingsLabel: string;
  navRequestsLabel: string;
  signOutLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  }

  const isRequests = pathname?.startsWith("/reception/requests");

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#E8E3DC] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#121212] text-[#C5A059]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-sm font-semibold text-[#121212]">
                {portalTitle}
              </h1>
              <p className="text-[11px] text-[#5A5A5A]">{fullName}</p>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <Link
              href="/reception"
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                !isRequests
                  ? "bg-[#121212] text-[#FAF8F5]"
                  : "border border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A] hover:text-[#121212]"
              }`}
            >
              <CalendarCheck2 className="h-3.5 w-3.5 text-[#C5A059]" />
              <span>{navBookingsLabel}</span>
            </Link>

            <Link
              href="/reception/requests"
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                isRequests
                  ? "bg-[#121212] text-[#FAF8F5]"
                  : "border border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A] hover:text-[#121212]"
              }`}
            >
              <BellRing className="h-3.5 w-3.5 text-[#C5A059]" />
              <span>{navRequestsLabel}</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <LocaleSwitcher currentLocale={locale} />
          <span className="rounded-full border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#121212]">
            {role}
          </span>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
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
