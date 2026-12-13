"use client";

import React, { useState } from "react";
import { KeyRound, UserPlus, Users } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export interface StaffMemberDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export function StaffManager({
  initialStaff,
  locale,
}: {
  initialStaff: StaffMemberDto[];
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const [staff, setStaff] = useState<StaffMemberDto[]>(initialStaff);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetId, setResetId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

  async function refreshStaff() {
    const res = await fetch("/api/owner/staff", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { staff?: StaffMemberDto[] };
    if (data.staff) setStaff(data.staff);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/owner/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone: phone || undefined,
          password,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Failed to create receptionist");
        return;
      }
      setFullName("");
      setEmail("");
      setPhone("");
      setPassword("");
      await refreshStaff();
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(member: StaffMemberDto) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/owner/staff/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !member.isActive }),
      });
      if (!res.ok) {
        setError("Failed to update staff status");
        return;
      }
      await refreshStaff();
    } finally {
      setBusy(false);
    }
  }

  async function submitReset(id: string) {
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/owner/staff/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      if (!res.ok) {
        setError("Failed to reset password");
        return;
      }
      setResetId(null);
      setNewPassword("");
      await refreshStaff();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
      <div className="flex items-center gap-2.5 border-b border-[#E8E3DC] pb-4">
        <Users className="h-5 w-5 text-[#C5A059]" />
        <div>
          <h2 className="font-editorial text-lg font-semibold text-[#121212]">
            {t.ownerStaffTitle}
          </h2>
          <p className="text-xs text-[#5A5A5A]">{t.ownerStaffSubtitle}</p>
        </div>
      </div>

      {error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      ) : null}

      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 sm:grid-cols-5"
      >
        <input
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder={t.guestFullNameLabel}
          className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
        />
        <input
          type="email"
          dir="ltr"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="staff@alqasr-hotel.sa"
          className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
        />
        <input
          type="text"
          dir="ltr"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+9665..."
          className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
        />
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (8+ chars)"
          className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#121212] px-4 py-2 text-xs font-medium text-[#FAF8F5]"
        >
          <UserPlus className="h-3.5 w-3.5 text-[#C5A059]" />
          <span>{t.ownerAddReceptionist}</span>
        </button>
      </form>

      <div className="divide-y divide-[#E8E3DC]">
        {staff.map((member) => (
          <div
            key={member.id}
            className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#121212]">
                  {member.fullName}
                </span>
                <span className="rounded bg-[#FAF8F5] px-1.5 py-0.5 font-mono text-[10px] text-[#5A5A5A]">
                  {member.role}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    member.isActive
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-rose-50 text-rose-800"
                  }`}
                >
                  {member.isActive ? t.ownerActiveBadge : t.ownerSuspendedBadge}
                </span>
              </div>
              <p dir="ltr" className="text-start text-[#5A5A5A]">
                {member.email} {member.phone ? `· ${member.phone}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {resetId === member.id ? (
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password"
                    className="rounded-lg border border-[#E8E3DC] px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void submitReset(member.id)}
                    className="rounded-full bg-[#121212] px-3 py-1 text-xs text-white"
                  >
                    {t.ownerSaveBtn}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setResetId(member.id);
                    setNewPassword("");
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E8E3DC] px-3 py-1.5 text-xs text-[#121212]"
                >
                  <KeyRound className="h-3 w-3 text-[#C5A059]" />
                  <span>{t.adminResetPassword}</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => void toggleActive(member)}
                className="rounded-full border border-[#E8E3DC] px-3 py-1.5 text-xs font-medium text-[#121212]"
              >
                {member.isActive ? t.adminSuspend : t.adminReactivate}
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
