"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BedDouble,
  LogOut,
  ShieldCheck,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { LocaleSwitcher } from "@/components/public/locale-switcher";

export function OwnerHeader({
  portalTitle,
  fullName,
  role,
  locale,
  labels,
}: {
  portalTitle: string;
  fullName: string;
  role: string;
  locale: Locale;
  labels: {
    overview: string;
    rooms: string;
    services: string;
    staff: string;
    signOut: string;
  };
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

  const navItems = [
    { href: "/owner", label: labels.overview, icon: BarChart3, exact: true },
    { href: "/owner/rooms", label: labels.rooms, icon: BedDouble, exact: false },
    {
      href: "/owner/services",
      label: labels.services,
      icon: UtensilsCrossed,
      exact: false,
    },
    { href: "/owner/staff", label: labels.staff, icon: Users, exact: false },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E8E3DC] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <div className="flex flex-wrap items-center gap-6">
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

          <nav className="flex flex-wrap items-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#121212] text-[#FAF8F5]"
                      : "border border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A] hover:text-[#121212]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-[#C5A059]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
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
            <span>{labels.signOut}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
