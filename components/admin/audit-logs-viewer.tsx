"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileSearch, Search } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

interface AuditLogEntryDto {
  id: string;
  actorUserId: string | null;
  actorRole: string;
  actionType: string;
  targetEntity: string;
  targetId: string | null;
  metadata: unknown;
  ipAddress: string | null;
  createdAt: string;
  actorUser: { fullName: string; email: string } | null;
}

export function AuditLogsViewer({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [logs, setLogs] = useState<AuditLogEntryDto[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    const params = new URLSearchParams({ limit: "80" });
    if (q.trim()) params.set("q", q.trim());
    if (role !== "ALL") params.set("role", role);
    if (from) params.set("from", from);
    if (to) params.set("to", to);

    const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      ok?: boolean;
      logs?: AuditLogEntryDto[];
    };
    if (data.ok && data.logs) setLogs(data.logs);
  }, [q, role, from, to]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-2.5">
          <FileSearch className="h-5 w-5 text-[#C5A059]" />
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#121212]">
              {t.adminAuditTitle}
            </h2>
            <p className="text-xs text-[#5A5A5A]">{t.adminAuditSubtitle}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C5A059]" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.adminAuditSearchPlaceholder}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] py-2 ps-9 pe-3 text-xs"
            />
          </div>

          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-xs"
          >
            <option value="ALL">All Roles</option>
            <option value="PLATFORM_OWNER">PLATFORM_OWNER</option>
            <option value="HOTEL_OWNER">HOTEL_OWNER</option>
            <option value="RECEPTIONIST">RECEPTIONIST</option>
            <option value="GUEST_SESSION">GUEST_SESSION</option>
            <option value="PUBLIC_GUEST">PUBLIC_GUEST</option>
            <option value="PAYMENT_WEBHOOK">PAYMENT_WEBHOOK</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-2 py-2 text-[11px] tabular-nums"
            />
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-2 py-2 text-[11px] tabular-nums"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF]">
        <table className="w-full text-start text-xs">
          <thead>
            <tr className="border-b border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A]">
              <th className="px-4 py-3 text-start">Action</th>
              <th className="px-4 py-3 text-start">Actor</th>
              <th className="px-4 py-3 text-start">Target</th>
              <th className="px-4 py-3 text-start">IP</th>
              <th className="px-4 py-3 text-start">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E3DC]">
            {logs.map((log) => (
              <React.Fragment key={log.id}>
                <tr
                  onClick={() =>
                    setExpandedId((cur) => (cur === log.id ? null : log.id))
                  }
                  className="cursor-pointer hover:bg-[#FAF8F5]"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-[#121212]">
                    {log.actionType}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{log.actorRole}</span>
                    {log.actorUser ? (
                      <span className="block text-[11px] text-[#5A5A5A]">
                        {log.actorUser.email}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#5A5A5A]">
                    {log.targetEntity}
                    {log.targetId ? `:${log.targetId}` : ""}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#5A5A5A]">
                    {log.ipAddress ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-[#5A5A5A] tabular-nums">
                    {new Date(log.createdAt).toLocaleString(
                      locale === "ar" ? "ar-SA" : "en-US"
                    )}
                  </td>
                </tr>
                {expandedId === log.id ? (
                  <tr className="bg-[#FAF8F5]">
                    <td colSpan={5} className="px-4 py-3">
                      <pre
                        dir="ltr"
                        className="overflow-x-auto rounded-lg border border-[#E8E3DC] bg-[#FFFFFF] p-3 font-mono text-[11px] text-[#121212]"
                      >
                        {JSON.stringify(log.metadata, null, 2)}
                      </pre>
                    </td>
                  </tr>
                ) : null}
              </React.Fragment>
            ))}

            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5A5A5A]">
                  {t.recNoRequests}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
