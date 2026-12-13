"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LoginForm({
  nextPath,
  initialError,
  labels,
}: {
  nextPath?: string;
  initialError?: string;
  labels: {
    emailLabel: string;
    passwordLabel: string;
    signInButton: string;
    signingInButton: string;
  };
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        body: JSON.stringify({ email, password }),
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

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label className="block text-sm font-medium text-slate-700" htmlFor="email">
          {labels.emailLabel}
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          placeholder="staff@alqasr-hotel.sa"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-sm font-medium text-slate-700" htmlFor="password">
          {labels.passwordLabel}
        </label>
        <input
          id="password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        />
      </div>

      <Button type="submit" disabled={loading} className="w-full">
        <LockKeyhole className="h-4 w-4" />
        {loading ? labels.signingInButton : labels.signInButton}
      </Button>
    </form>
  );
}
