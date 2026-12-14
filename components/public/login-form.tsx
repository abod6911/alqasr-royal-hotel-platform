"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldAlert, Sparkles } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

const DEMO_ACCOUNTS = [
  {
    roleAr: "المسؤول العام (التخصيص والـ 360°)",
    roleEn: "Platform Owner (Admin & 360°)",
    email: "platform@alqasr-hotel.sa",
    secret: "Platform@2026!",
  },
  {
    roleAr: "مالك الفندق (التقارير والغرف)",
    roleEn: "Hotel Owner (Rooms & KPIs)",
    email: "owner@alqasr-hotel.sa",
    secret: "Owner@2026!",
  },
  {
    roleAr: "موظفة الاستقبال والكاشير",
    roleEn: "Receptionist / Cashier",
    email: "reception@alqasr-hotel.sa",
    secret: "Reception@2026!",
  },
] as const;

export function LoginForm({
  nextPath,
  initialError,
  locale = "ar",
  showDemoAccess = false,
  labels,
}: {
  nextPath?: string;
  initialError?: string;
  locale?: Locale;
  showDemoAccess?: boolean;
  labels: {
    emailLabel: string;
    passwordLabel: string;
    signInButton: string;
    signingInButton: string;
  };
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function submitCredentials(nextEmail: string, nextPassword: string) {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        user?: { role: "PLATFORM_OWNER" | "HOTEL_OWNER" | "RECEPTIONIST" };
        error?: { message?: string };
      };

      if (!res.ok || !data.ok || !data.user) {
        setError(data.error?.message ?? "Authentication failed");
        setLoading(false);
        return;
      }

      const roleTarget =
        data.user.role === "PLATFORM_OWNER"
          ? "/admin"
          : data.user.role === "HOTEL_OWNER"
            ? "/owner"
            : "/reception";

      const target =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : roleTarget;

      router.push(target);
      router.refresh();
    } catch {
      setError("Network error while signing in");
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitCredentials(email, password);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#5A5A5A]" htmlFor="email">
            {labels.emailLabel}
          </label>
          <input
            id="email"
            type="email"
            dir="ltr"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#121212] focus:border-[var(--brand-accent,#C5A059)] focus:bg-[#FFFFFF] focus:outline-none"
            placeholder="platform@alqasr-hotel.sa"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#5A5A5A]" htmlFor="password">
            {labels.passwordLabel}
          </label>
          <input
            id="password"
            type="password"
            dir="ltr"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#121212] focus:border-[var(--brand-accent,#C5A059)] focus:bg-[#FFFFFF] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--brand-primary,#121212)] px-5 py-2.5 text-sm font-medium text-[var(--brand-primary-fg,#FAF8F5)] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <LockKeyhole className="h-4 w-4 text-[var(--brand-accent,#C5A059)]" />
          <span>{loading ? labels.signingInButton : labels.signInButton}</span>
        </button>
      </form>

      {showDemoAccess ? (
        <div className="space-y-2 border-t border-[#E8E3DC] pt-4">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#5A5A5A]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
            <span>
              {isAr
                ? "دخول سريع لتجربة البوابات (بيئة المعاينة):"
                : "Quick Portal Preview Access:"}
            </span>
          </p>
          <div className="grid gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.secret);
                  void submitCredentials(acc.email, acc.secret);
                }}
                className="flex items-center justify-between rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-start text-xs transition hover:border-[var(--brand-accent,#C5A059)] disabled:opacity-50"
              >
                <span className="font-medium text-[#121212]">
                  {isAr ? acc.roleAr : acc.roleEn}
                </span>
                <span className="font-mono text-[10px] text-[#5A5A5A]" dir="ltr">
                  {acc.email}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
