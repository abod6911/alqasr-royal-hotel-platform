"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LockKeyhole, ShieldAlert } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

export function LoginForm({
  nextPath,
  initialError,
  locale = "ar",
  labels,
}: {
  nextPath?: string;
  initialError?: string;
  locale?: Locale;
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
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        user?: { role: "PLATFORM_OWNER" | "HOTEL_OWNER" | "RECEPTIONIST" };
        error?: { message?: string };
      };

      if (!res.ok || !data.ok || !data.user) {
        setError(
          data.error?.message ??
            (isAr
              ? "البريد الإلكتروني أو كلمة المرور غير صحيحة"
              : "Invalid email or password")
        );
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
      setError(
        isAr
          ? "حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى"
          : "Network error while signing in"
      );
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-[#121212]" htmlFor="email">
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
          className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-3 text-sm text-[#121212] transition-colors focus:border-[var(--brand-accent,#C5A059)] focus:bg-[#FFFFFF] focus:outline-none"
          placeholder="name@hotel-domain.com"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-[#121212]" htmlFor="password">
          {labels.passwordLabel}
        </label>
        <div className="relative">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            dir="ltr"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-3 pe-10 text-sm text-[#121212] transition-colors focus:border-[var(--brand-accent,#C5A059)] focus:bg-[#FFFFFF] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute end-3 top-1/2 -translate-y-1/2 text-[#5A5A5A] hover:text-[#121212]"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="btn-brand-primary mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 px-5 py-3 text-sm font-medium disabled:opacity-50"
      >
        <LockKeyhole className="h-4 w-4 text-[var(--brand-accent,#C5A059)]" />
        <span>{loading ? labels.signingInButton : labels.signInButton}</span>
      </button>

      <p className="pt-1 text-center text-[11px] text-[#5A5A5A]">
        {isAr
          ? "وصول مشفر ومحمي بالكامل لطاقم ومالك المشروع فقط."
          : "Encrypted private access for authorized hotel and platform staff only."}
      </p>
    </form>
  );
}
