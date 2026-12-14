"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Compass,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

interface ViewpointPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  yawPercent: number;
  tilt: number;
}

const VIEWPOINT_PRESETS: ViewpointPreset[] = [
  { id: "suite", labelAr: "بانوراما كاملة", labelEn: "Full Suite", yawPercent: 0, tilt: 50 },
  { id: "bed", labelAr: "منطقة السرير", labelEn: "Bed Area", yawPercent: 28, tilt: 56 },
  { id: "lounge", labelAr: "ركن الجلسة", labelEn: "Lounge", yawPercent: 56, tilt: 48 },
  { id: "view", labelAr: "الإطلالة", labelEn: "Skyline View", yawPercent: 82, tilt: 40 },
];

export function RoomPanorama360Viewer({
  panoramaUrl,
  roomTitle,
  locale,
  compact = false,
}: {
  panoramaUrl: string;
  roomTitle: string;
  locale: Locale;
  compact?: boolean;
}) {
  const isAr = locale === "ar";
  const [yaw, setYaw] = useState(18); // 0..100 horizontal % around 360°
  const [tilt, setTilt] = useState(50); // 15..85 vertical %
  const [zoom, setZoom] = useState(1.18);
  const [autoRotate, setAutoRotate] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerStart = useRef<{ x: number; y: number; yaw: number; tilt: number } | null>(
    null
  );
  const velocityRef = useRef(0);

  // Smooth auto-orbit + inertia
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!dragging) {
        if (Math.abs(velocityRef.current) > 0.02) {
          setYaw((prev) => (prev + velocityRef.current + 100) % 100);
          velocityRef.current *= 0.92;
        } else if (autoRotate) {
          setYaw((prev) => (prev + dt * 2.8) % 100);
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoRotate, dragging]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
      setAutoRotate(false);
      velocityRef.current = 0;
      pointerStart.current = {
        x: e.clientX,
        y: e.clientY,
        yaw,
        tilt,
      };
    },
    [yaw, tilt]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging || !pointerStart.current) return;
      const dx = e.clientX - pointerStart.current.x;
      const dy = e.clientY - pointerStart.current.y;
      const nextYaw = (pointerStart.current.yaw - dx * 0.14 + 1000) % 100;
      const nextTilt = Math.max(15, Math.min(85, pointerStart.current.tilt - dy * 0.12));
      velocityRef.current = -dx * 0.015;
      setYaw(nextYaw);
      setTilt(nextTilt);
    },
    [dragging]
  );

  const handlePointerUp = useCallback(() => {
    setDragging(false);
    pointerStart.current = null;
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const degrees = Math.round(((yaw % 100) / 100) * 360);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden rounded-2xl border border-[#E8E3DC] bg-[#121212] select-none ${
        compact ? "h-[360px] sm:h-[420px]" : "h-[400px] sm:h-[480px]"
      }`}
    >
      {/* Interactive 360° Seamless Panoramic Canvas */}
      <div
        role="application"
        aria-label={
          isAr ? `عرض 360 درجة للغرفة: ${roomTitle}` : `360° room view: ${roomTitle}`
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={(e) => {
          e.preventDefault();
          setZoom((z) => Math.max(1, Math.min(2.1, z + (e.deltaY < 0 ? 0.12 : -0.12))));
        }}
        className={`relative h-full w-full touch-none ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div
          className="absolute inset-0 transition-transform duration-150 ease-out"
          style={{
            backgroundImage: `url("${panoramaUrl}")`,
            backgroundRepeat: "repeat-x",
            backgroundSize: `${Math.round(zoom * 195)}% auto`,
            backgroundPosition: `${yaw}% ${tilt}%`,
          }}
        />
        {/* Subtle depth vignette */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/35" />
      </div>

      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-4 top-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/55 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md">
          <Compass className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
          <span>{isAr ? "جولة افتراضية 360°" : "360° Interactive Tour"}</span>
          <span className="text-white/70 tabular-nums" dir="ltr">
            {degrees}°
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((a) => !a)}
            title={isAr ? "تدوير تلقائي" : "Auto-rotate"}
            className="rounded-full border border-white/20 bg-black/55 p-2 text-white backdrop-blur-md transition hover:bg-black/80"
          >
            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.1, Number((z + 0.18).toFixed(2))))}
            title={isAr ? "تكبير" : "Zoom in"}
            className="rounded-full border border-white/20 bg-black/55 p-2 text-white backdrop-blur-md transition hover:bg-black/80"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.18).toFixed(2))))}
            title={isAr ? "تصغير" : "Zoom out"}
            className="rounded-full border border-white/20 bg-black/55 p-2 text-white backdrop-blur-md transition hover:bg-black/80"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setYaw(18);
              setTilt(50);
              setZoom(1.18);
              setAutoRotate(true);
            }}
            title={isAr ? "إعادة ضبط الزاوية" : "Reset angle"}
            className="rounded-full border border-white/20 bg-black/55 p-2 text-white backdrop-blur-md transition hover:bg-black/80"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title={isAr ? "ملء الشاشة" : "Fullscreen"}
            className="rounded-full border border-white/20 bg-black/55 p-2 text-white backdrop-blur-md transition hover:bg-black/80"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Bottom Angle Presets + Drag Hint */}
      <div className="pointer-events-none absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-3">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {VIEWPOINT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setAutoRotate(false);
                setYaw(preset.yawPercent);
                setTilt(preset.tilt);
              }}
              className="rounded-full border border-white/20 bg-black/55 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md transition hover:border-[var(--brand-accent,#C5A059)] hover:bg-black/80"
            >
              {isAr ? preset.labelAr : preset.labelEn}
            </button>
          ))}
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-[11px] text-white/85 backdrop-blur-sm">
          <MoveHorizontal className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
          {isAr
            ? "اسحب للنظر في جميع الاتجاهات"
            : "Drag in any direction to look around"}
        </span>
      </div>
    </div>
  );
}

export function Room360QuickModal({
  open,
  onClose,
  panoramaUrl,
  roomTitle,
  detailHref,
  locale,
}: {
  open: boolean;
  onClose: () => void;
  panoramaUrl: string;
  roomTitle: string;
  detailHref: string;
  locale: Locale;
}) {
  const isAr = locale === "ar";

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={roomTitle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl overflow-hidden rounded-3xl border border-[#E8E3DC] bg-[#FFFFFF] p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-accent,#C5A059)]">
              {isAr ? "معاينة سريعة قبل الحجز" : "Pre-Booking 360° Preview"}
            </p>
            <h3 className="font-editorial text-xl font-semibold text-[#121212]">
              {roomTitle}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="rounded-full border border-[#E8E3DC] bg-[#FAF8F5] p-2 text-[#121212] transition hover:border-[#121212]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <RoomPanorama360Viewer
          panoramaUrl={panoramaUrl}
          roomTitle={roomTitle}
          locale={locale}
          compact
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#5A5A5A]">
            {isAr
              ? "استعرض الغرفة من كل الزوايا، أو انتقل للصفحة الكاملة للاطلاع على المواصفات والحجز."
              : "Inspect the room from every angle, or continue to the full suite page to reserve."}
          </p>

          <Link
            href={detailHref}
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-primary,#121212)] px-5 py-2.5 text-xs font-medium text-[var(--brand-primary-fg,#FAF8F5)] transition hover:opacity-90"
          >
            {isAr ? "فتح تفاصيل الغرفة الكاملة" : "Open Full Suite Details"}
          </Link>
        </div>
      </div>
    </div>
  );
}
