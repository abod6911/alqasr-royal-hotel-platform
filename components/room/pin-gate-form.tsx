"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldAlert } from "lucide-react";

export function RoomPinGateForm({
  roomNumber,
  labels,
}: {
  roomNumber: string;
  labels: {
    pinLabel: string;
    submitButton: string;
    submittingButton: string;
  };
}) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/room/${encodeURIComponent(roomNumber)}/verify-pin`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin }),
        }
      );

      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };

      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Invalid room PIN");
        setLoading(false);
        return;
      }

      router.refresh();
    } catch {
      setError("Network error while verifying PIN");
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
        <label
          className="block text-xs font-medium text-[#5A5A5A]"
          htmlFor="pin"
        >
          {labels.pinLabel}
        </label>
        <input
          id="pin"
          type="password"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          required
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-3 text-center font-mono text-xl tracking-[0.3em] text-[#121212] focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
          placeholder="••••••"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#121212] px-6 py-3 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A] disabled:opacity-50"
      >
        <KeyRound className="h-4 w-4 text-[#C5A059]" />
        <span>{loading ? labels.submittingButton : labels.submitButton}</span>
      </button>
    </form>
  );
}
