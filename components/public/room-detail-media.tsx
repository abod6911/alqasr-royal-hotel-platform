"use client";

import React, { useState } from "react";
import { Compass, Images } from "lucide-react";
import { useFeatureFlag } from "@/lib/feature-flags/client";
import type { Locale } from "@/lib/i18n/config";
import { RoomGallery } from "./room-gallery";
import { RoomPanorama360Viewer } from "./room-panorama-360";

export function RoomDetailMedia({
  images,
  panoramaUrl,
  title,
  photosLabel,
  locale,
}: {
  images: string[];
  panoramaUrl: string;
  title: string;
  photosLabel: string;
  locale: Locale;
}) {
  const tour360Enabled = useFeatureFlag("enable_360_room_tour");
  const [mode, setMode] = useState<"gallery" | "360">("gallery");
  const isAr = locale === "ar";

  return (
    <div className="space-y-4">
      {tour360Enabled ? (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#FFFFFF] p-1">
          <button
            type="button"
            onClick={() => setMode("gallery")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              mode === "gallery"
                ? "bg-[var(--brand-primary,#121212)] text-[var(--brand-primary-fg,#FAF8F5)]"
                : "text-[#5A5A5A] hover:text-[#121212]"
            }`}
          >
            <Images className="h-3.5 w-3.5" />
            <span>{isAr ? "معرض الصور" : "Photo Gallery"}</span>
          </button>

          <button
            type="button"
            onClick={() => setMode("360")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              mode === "360"
                ? "bg-[var(--brand-primary,#121212)] text-[var(--brand-primary-fg,#FAF8F5)]"
                : "text-[#5A5A5A] hover:text-[#121212]"
            }`}
          >
            <Compass className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
            <span>{isAr ? "جولة الغرفة 360°" : "360° Interactive View"}</span>
          </button>
        </div>
      ) : null}

      {tour360Enabled && mode === "360" ? (
        <RoomPanorama360Viewer
          panoramaUrl={panoramaUrl}
          roomTitle={title}
          locale={locale}
        />
      ) : (
        <RoomGallery
          images={images}
          title={title}
          photosLabel={photosLabel}
        />
      )}
    </div>
  );
}
