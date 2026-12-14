"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useFeatureFlag } from "@/lib/feature-flags/client";
import type { Locale } from "@/lib/i18n/config";
import { useLiveHotelSettings } from "@/lib/live-config/client";
import type { PublicHotelSettings } from "@/lib/public/types";

function parseEmbedUrl(raw: string): { kind: "youtube" | "vimeo" | "video"; src: string } {
  const url = raw.trim();
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  if (ytMatch?.[1]) {
    const id = ytMatch[1];
    return {
      kind: "youtube",
      src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1`,
    };
  }
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch?.[1]) {
    const id = vimeoMatch[1];
    return {
      kind: "vimeo",
      src: `https://player.vimeo.com/video/${id}?background=1&autoplay=1&loop=1&muted=1`,
    };
  }
  return { kind: "video", src: url };
}

export function HeroMediaBackdrop({
  locale,
  hotel: initialHotel,
}: {
  locale: Locale;
  hotel: PublicHotelSettings;
}) {
  const liveHotel = useLiveHotelSettings();
  const videoFlagEnabled = useFeatureFlag("enable_hero_video");
  const hotel = liveHotel.nameAr ? liveHotel : initialHotel;
  const custom = hotel.customization;

  const [videoFailed, setVideoFailed] = useState(false);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const rawVideoUrl = custom?.heroVideoUrl?.trim() || "";
  const shouldPlayVideo =
    videoFlagEnabled &&
    Boolean(custom?.heroVideoEnabled) &&
    rawVideoUrl.length > 0 &&
    !videoFailed;

  useEffect(() => {
    setVideoFailed(false);
    setPaused(false);
  }, [rawVideoUrl]);

  const parsed = shouldPlayVideo ? parseEmbedUrl(rawVideoUrl) : null;
  const posterUrl =
    custom?.heroImageUrl ||
    "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=2000&q=85";

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => null);
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  };

  return (
    <>
      <img
        src={posterUrl}
        alt={locale === "ar" ? hotel.nameAr : hotel.nameEn}
        className="animate-hero-zoom absolute inset-0 h-full w-full object-cover"
      />

      {parsed?.kind === "video" ? (
        <video
          ref={videoRef}
          key={parsed.src}
          src={parsed.src}
          poster={posterUrl}
          autoPlay
          muted={muted}
          loop
          playsInline
          onError={() => setVideoFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      {parsed && (parsed.kind === "youtube" || parsed.kind === "vimeo") ? (
        <iframe
          key={parsed.src}
          src={parsed.src}
          title={locale === "ar" ? hotel.nameAr : hotel.nameEn}
          allow="autoplay; fullscreen; picture-in-picture"
          className="pointer-events-none absolute inset-0 h-full w-full scale-[1.2] border-0 object-cover"
        />
      ) : null}

      <div className="absolute inset-0 bg-gradient-to-t from-[#121212]/85 via-[#121212]/48 to-[#121212]/25" />

      {parsed?.kind === "video" ? (
        <div className="absolute end-4 top-4 z-20 flex items-center gap-1.5 sm:end-6 sm:top-6">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={paused ? "Play ambient video" : "Pause ambient video"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/75 active:scale-95"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute ambient video" : "Mute ambient video"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/75 active:scale-95"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      ) : null}
    </>
  );
}
