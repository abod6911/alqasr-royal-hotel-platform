"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, Eye, EyeOff, Wifi } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export function WifiAccessCard({
  roomNumber,
  locale,
  onSessionRevoked,
}: {
  roomNumber: string;
  locale: Locale;
  onSessionRevoked: () => void;
}) {
  const t = getDictionary(locale);
  const [wifi, setWifi] = useState<{
    ssid: string;
    password: string;
    qrCodeDataUrl: string;
  } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/room/${encodeURIComponent(roomNumber)}/wifi`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (res.status === 401) {
          onSessionRevoked();
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          wifi?: { ssid: string; password: string; qrCodeDataUrl: string };
        };
        if (active && data.ok && data.wifi) {
          setWifi(data.wifi);
        }
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [roomNumber, onSessionRevoked]);

  if (!wifi) return null;

  async function handleCopy() {
    if (!wifi) return;
    await navigator.clipboard?.writeText(wifi.password).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  return (
    <section className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5 shadow-sm">
      <div className="flex items-center gap-2.5 border-b border-[#E8E3DC] pb-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] text-[#C5A059]">
          <Wifi className="h-4 w-4" />
        </span>
        <h2 className="font-editorial text-lg font-semibold text-[#121212]">
          {t.roomWifiTitle}
        </h2>
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="w-full space-y-3">
          <div>
            <p className="text-[11px] text-[#5A5A5A]">{t.roomWifiSsid}</p>
            <p dir="ltr" className="text-start font-mono text-sm font-semibold text-[#121212]">
              {wifi.ssid}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#5A5A5A]">{t.roomWifiPass}</p>
            <div className="mt-1 flex items-center gap-2">
              <code
                dir="ltr"
                className="rounded-lg border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-1.5 font-mono text-sm text-[#121212]"
              >
                {revealed ? wifi.password : "••••••••••••"}
              </code>
              <button
                type="button"
                onClick={() => setRevealed((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] px-2.5 py-1.5 text-xs text-[#5A5A5A] hover:text-[#121212]"
              >
                {revealed ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span>{revealed ? t.roomWifiHide : t.roomWifiShow}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-2 rounded-full bg-[#121212] px-5 py-2 text-xs font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#C5A059]" />
            )}
            <span>{copied ? t.roomWifiCopied : t.roomWifiCopy}</span>
          </button>
        </div>

        <div className="shrink-0 text-center">
          <img
            src={wifi.qrCodeDataUrl}
            alt={`Wi-Fi QR for ${wifi.ssid}`}
            className="mx-auto h-32 w-32 rounded-xl border border-[#E8E3DC] p-1.5"
          />
          <p className="mt-1.5 max-w-[140px] text-[10px] text-[#5A5A5A]">
            {t.roomWifiScanHint}
          </p>
        </div>
      </div>
    </section>
  );
}
