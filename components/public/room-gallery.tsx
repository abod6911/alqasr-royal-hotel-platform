"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";

export function RoomGallery({
  images,
  title,
  photosLabel,
}: {
  images: string[];
  title: string;
  photosLabel: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const safeImages = images.length > 0 ? images : [];

  const close = useCallback(() => setActiveIndex(null), []);
  const prev = useCallback(() => {
    setActiveIndex((i) =>
      i === null ? null : (i - 1 + safeImages.length) % safeImages.length
    );
  }, [safeImages.length]);
  const next = useCallback(() => {
    setActiveIndex((i) =>
      i === null ? null : (i + 1) % safeImages.length
    );
  }, [safeImages.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, close, prev, next]);

  if (safeImages.length === 0) return null;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveIndex(0)}
          className="group relative aspect-[16/10] overflow-hidden rounded-2xl border border-[#E8E3DC] bg-[#EFECE6] sm:col-span-3 sm:aspect-[16/10]"
        >
          <Image
            src={safeImages[0]!}
            alt={`${title} — 1`}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 70vw"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <span className="absolute bottom-3 end-3 inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#FFFFFF]/90 px-3 py-1.5 text-xs font-medium text-[#121212] backdrop-blur-sm tabular-nums">
            <Images className="h-3.5 w-3.5 text-[#C5A059]" />
            {safeImages.length} {photosLabel}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
          {safeImages.slice(1, 3).map((src, idx) => (
            <button
              key={src}
              type="button"
              onClick={() => setActiveIndex(idx + 1)}
              className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#E8E3DC] bg-[#EFECE6] sm:aspect-auto sm:h-full"
            >
              <Image
                src={src}
                alt={`${title} — ${idx + 2}`}
                fill
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {activeIndex !== null ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#121212]/92 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <button
              type="button"
              onClick={close}
              aria-label="Close gallery"
              className="absolute end-5 top-5 rounded-full border border-white/20 bg-white/10 p-2.5 text-white transition hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={prev}
              aria-label="Previous photo"
              className="absolute start-4 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-white/10 p-3 text-white transition hover:bg-white/20"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="relative h-[70vh] w-full max-w-5xl overflow-hidden rounded-2xl">
              <Image
                src={safeImages[activeIndex]!}
                alt={`${title} — ${activeIndex + 1}`}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>

            <button
              type="button"
              onClick={next}
              aria-label="Next photo"
              className="absolute end-4 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-white/10 p-3 text-white transition hover:bg-white/20"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="absolute bottom-5 rounded-full bg-white/10 px-4 py-1.5 text-xs text-white tabular-nums">
              {activeIndex + 1} / {safeImages.length}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
