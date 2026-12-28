import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  OBSIDIAN_ARCH_VIEWBOX,
  OBSIDIAN_BASE_FACETS,
  OBSIDIAN_BASE_LINE,
  OBSIDIAN_CROWN_FACETS,
  OBSIDIAN_PILLAR_FACETS,
  OBSIDIAN_PILLAR_STRIPS,
  OBSIDIAN_SPANDREL_FACETS,
  OBSIDIAN_WIREFRAME_PATHS,
  ObsidianSvgDefs,
} from "./BrandLogo";

export const OBSIDIAN_INTRO_STORAGE_KEY = "obsidian_intro_seen";

const WORDMARK_EXIT_MS = 2250; // After ~200ms hero hold (2.05s -> 2.25s)
const FLIGHT_START_MS = 2480; // After 230ms clean text dissolve (2.25s -> 2.48s)
const FLIGHT_DURATION_MS = 1050; // Unhurried regal glide (2.48s -> 3.53s)
const HANDOFF_BUFFER_MS = 20; // Sub-pixel lock & unmount (~3.55s)
const HARD_FAILSAFE_MS = 5200;

const BACKDROP_DELAY_MS = 500; // ~48% of 1050ms flight remains opaque #050505
const BACKDROP_FADE_MS = FLIGHT_DURATION_MS - BACKDROP_DELAY_MS; // ~52% (550ms)

const EASE_STATELY = [0.19, 1, 0.22, 1] as const;
const EASE_FLIGHT = "cubic-bezier(0.22, 1, 0.36, 1)";

const WORDMARK_LETTERS = ["O", "B", "S", "I", "D", "I", "A", "N"] as const;

const COPY_MICRO = {
  ar: "أهلاً بك في أوبسيديان",
  en: "WELCOME TO OBSIDIAN",
} as const;

type IntroPhase = "idle" | "play" | "text-exit" | "fly" | "done";

interface FlightTransform {
  dx: number;
  dy: number;
  scaleX: number;
  scaleY: number;
}

export function isReducedMotionPreferred(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  } catch {
    return false;
  }
}

export function isReplayIntroRequested(): boolean {
  try {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("replayIntro") === "1";
  } catch {
    return false;
  }
}

export function shouldPlayObsidianIntro(): boolean {
  if (typeof window === "undefined") return false;
  if (isReducedMotionPreferred()) return false;
  if (isReplayIntroRequested()) return true;
  try {
    return window.sessionStorage.getItem(OBSIDIAN_INTRO_STORAGE_KEY) !== "1";
  } catch {
    return true;
  }
}

function findVisibleLogoSvg(): SVGElement | HTMLElement | null {
  if (typeof document === "undefined") return null;
  const candidates = document.querySelectorAll<HTMLElement>("[data-intro-logo-target]");
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;
    return el.querySelector("svg") ?? el;
  }
  return null;
}

function measureFlight(baseHeight: number): FlightTransform | null {
  const target = findVisibleLogoSvg();
  if (!target) return null;
  const baseWidth = Math.round((baseHeight * 100) / 120);
  const rect = target.getBoundingClientRect();
  return {
    dx: rect.left + rect.width / 2 - window.innerWidth / 2,
    dy: rect.top + rect.height / 2 - window.innerHeight / 2,
    scaleX: rect.width / baseWidth,
    scaleY: rect.height / baseHeight,
  };
}

export const CinematicLogoIntro: React.FC = () => {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const microCopy = isAr ? COPY_MICRO.ar : COPY_MICRO.en;

  const [phase, setPhase] = useState<IntroPhase>(() =>
    shouldPlayObsidianIntro() ? "play" : "done"
  );
  const [flight, setFlight] = useState<FlightTransform | null>(null);
  const [baseHeight, setBaseHeight] = useState<number>(() =>
    typeof window !== "undefined" && window.innerWidth < 640 ? 96 : 120
  );

  const startedRef = useRef(false);
  const finishedRef = useRef(false);
  const baseHeightRef = useRef(baseHeight);
  baseHeightRef.current = baseHeight;

  const savedOverflowRef = useRef<{ html: string; body: string } | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearScheduled = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const restoreDomLocks = useCallback(() => {
    if (typeof document === "undefined") return;
    document.documentElement.removeAttribute("data-obsidian-intro");
    document.documentElement.removeAttribute("data-obsidian-intro-pending");
    if (savedOverflowRef.current) {
      document.documentElement.style.overflow = savedOverflowRef.current.html;
      document.body.style.overflow = savedOverflowRef.current.body;
      savedOverflowRef.current = null;
    }
  }, []);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearScheduled();
    restoreDomLocks();
    try {
      window.sessionStorage.setItem(OBSIDIAN_INTRO_STORAGE_KEY, "1");
    } catch {}
    setPhase("done");
  }, [clearScheduled, restoreDomLocks]);

  useLayoutEffect(() => {
    if (startedRef.current || finishedRef.current) return;
    startedRef.current = true;

    if (!shouldPlayObsidianIntro()) {
      finish();
      return;
    }

    const h = window.innerWidth < 640 ? 96 : 120;
    baseHeightRef.current = h;
    setBaseHeight(h);

    savedOverflowRef.current = {
      html: document.documentElement.style.overflow,
      body: document.body.style.overflow,
    };
    document.documentElement.setAttribute("data-obsidian-intro", "active");
    document.documentElement.removeAttribute("data-obsidian-intro-pending");
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    setPhase("play");

    const exitTimer = window.setTimeout(() => {
      if (finishedRef.current) return;
      setPhase("text-exit");
    }, WORDMARK_EXIT_MS);

    const flyTimer = window.setTimeout(() => {
      if (finishedRef.current) return;
      setFlight(measureFlight(baseHeightRef.current));
      setPhase("fly");
    }, FLIGHT_START_MS);

    const doneTimer = window.setTimeout(() => {
      finish();
    }, FLIGHT_START_MS + FLIGHT_DURATION_MS + HANDOFF_BUFFER_MS);

    const failsafeTimer = window.setTimeout(() => {
      finish();
    }, HARD_FAILSAFE_MS);

    timersRef.current.push(exitTimer, flyTimer, doneTimer, failsafeTimer);
  }, [finish]);

  useEffect(() => {
    if (phase !== "fly") return;
    const handleResize = () => {
      setFlight(measureFlight(baseHeightRef.current));
    };
    window.addEventListener("resize", handleResize, { passive: true });
    return () => window.removeEventListener("resize", handleResize);
  }, [phase]);

  useEffect(() => {
    return () => {
      clearScheduled();
      restoreDomLocks();
    };
  }, [clearScheduled, restoreDomLocks]);

  if (phase === "done" || phase === "idle") return null;

  const baseWidth = Math.round((baseHeight * 100) / 120);
  const isTextExiting = phase === "text-exit";
  const isFlying = phase === "fly";
  const hasFlightTarget = isFlying && flight !== null;

  const logoTransform = hasFlightTarget
    ? `translate3d(${flight.dx}px, ${flight.dy}px, 0) scale(${flight.scaleX}, ${flight.scaleY})`
    : "translate3d(0, 0, 0) scale(1, 1)";

  const logoOpacity = isFlying && !hasFlightTarget ? 0 : 1;
  const wordmarkTop = `calc(50% + ${baseHeight / 2 + 24}px)`;

  return (
    <div
      data-testid="obsidian-logo-intro"
      data-phase={phase}
      aria-hidden="true"
      className={`fixed inset-0 z-[9999] overflow-hidden select-none ${
        isFlying ? "pointer-events-none" : "pointer-events-auto"
      }`}
    >
      {/* Pure Empty Pitch-Black Obsidian Canvas Only (Zero rays, glows, or boxes) */}
      <div
        data-testid="obsidian-intro-backdrop"
        className="absolute inset-0"
        style={{
          backgroundColor: "#050505",
          opacity: isFlying ? 0 : 1,
          transition: isFlying
            ? `opacity ${BACKDROP_FADE_MS}ms ${EASE_FLIGHT} ${BACKDROP_DELAY_MS}ms`
            : "none",
          willChange: "opacity",
        }}
      />

      {/* Editorial Serif Wordmark & Localized Welcome Micro-Text (masked baseline reveal) */}
      <div
        data-testid="obsidian-intro-wordmark"
        className="fixed inset-x-0 pointer-events-none px-4 text-center"
        style={{ top: wordmarkTop }}
      >
        <div
          className="overflow-hidden"
          style={{
            opacity: isTextExiting || isFlying ? 0 : 1,
            transform: isTextExiting || isFlying ? "translate3d(0, -5px, 0)" : "translate3d(0, 0, 0)",
            transition: isTextExiting || isFlying
              ? "opacity 210ms cubic-bezier(0.22, 1, 0.36, 1), transform 210ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
          }}
        >
          <motion.div
            dir="ltr"
            className="font-editorial text-[26px] sm:text-[32px] font-semibold text-[#F6F4EF] leading-tight whitespace-nowrap inline-flex items-baseline justify-center"
            initial={{ letterSpacing: "0.42em" }}
            animate={{ letterSpacing: "0.28em" }}
            transition={{ duration: 0.8, delay: 1.15, ease: EASE_STATELY }}
            style={{
              paddingInlineStart: "0.28em",
              willChange: "letter-spacing",
            }}
          >
            {WORDMARK_LETTERS.map((char, idx) => (
              <motion.span
                key={`${char}-${idx}`}
                className="inline-block"
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{
                  duration: 0.48,
                  delay: 1.15 + idx * 0.045,
                  ease: EASE_STATELY,
                }}
                style={{ willChange: "transform, opacity" }}
              >
                {char}
              </motion.span>
            ))}
          </motion.div>
        </div>

        <div
          className="overflow-hidden mt-2"
          style={{
            opacity: isTextExiting || isFlying ? 0 : 1,
            transform: isTextExiting || isFlying ? "translate3d(0, -5px, 0)" : "translate3d(0, 0, 0)",
            transition: isTextExiting || isFlying
              ? "opacity 190ms cubic-bezier(0.22, 1, 0.36, 1), transform 190ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
          }}
        >
          <motion.p
            dir={isAr ? "rtl" : "ltr"}
            className={`text-[10px] sm:text-[11px] font-medium text-[#C5A059] whitespace-nowrap ${
              isAr ? "tracking-[0.04em]" : "tracking-[0.22em]"
            }`}
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 0.88 }}
            transition={{ duration: 0.45, delay: 1.5, ease: EASE_STATELY }}
            style={{ willChange: "transform, opacity" }}
          >
            {microCopy}
          </motion.p>
        </div>
      </div>

      {/* Pure Geometric Faceted Arch Portal SVG (No card, box, or shadow) */}
      <div
        data-testid="obsidian-intro-logo"
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          width: baseWidth,
          height: baseHeight,
          marginLeft: -baseWidth / 2,
          marginTop: -baseHeight / 2,
          transformOrigin: "center center",
          transform: logoTransform,
          opacity: logoOpacity,
          transition: isFlying
            ? `transform ${FLIGHT_DURATION_MS}ms ${EASE_FLIGHT}, opacity 240ms ease`
            : "none",
          backgroundColor: "transparent",
          willChange: "transform, opacity",
        }}
        className="pointer-events-none"
      >
        <motion.svg
          width={baseWidth}
          height={baseHeight}
          viewBox={OBSIDIAN_ARCH_VIEWBOX}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ display: "block", width: "100%", height: "100%", transformOrigin: "center center" }}
          initial={{ scale: 0.94 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.95, ease: EASE_STATELY }}
        >
          <ObsidianSvgDefs idPrefix="obsidian-intro" />
          <defs>
            {/* Strict clipPath keeping champagne-gold sheen strictly inside facets */}
            <clipPath id="obsidian-arch-facets-clip">
              {OBSIDIAN_PILLAR_STRIPS.map((f, i) => (
                <path key={`cp-low-${i}`} d={f.d} />
              ))}
              {OBSIDIAN_PILLAR_FACETS.map((f, i) => (
                <path key={`cp-pil-${i}`} d={f.d} />
              ))}
              {OBSIDIAN_CROWN_FACETS.map((f, i) => (
                <path key={`cp-crn-${i}`} d={f.d} />
              ))}
            </clipPath>
            <linearGradient id="obsidian-gold-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(230,199,125,0)" />
              <stop offset="44%" stopColor="rgba(230,199,125,0.82)" />
              <stop offset="56%" stopColor="rgba(197,160,89,0.88)" />
              <stop offset="100%" stopColor="rgba(197,160,89,0)" />
            </linearGradient>
          </defs>

          {/* Stage 1B — Tier 0: Base wedges materialize (0.35s) */}
          {OBSIDIAN_BASE_FACETS.map((d, i) => (
            <motion.path
              key={`base-${i}`}
              d={d}
              fill="url(#obsidian-intro-base-dark)"
              initial={{ opacity: 0, scaleY: 0.92 }}
              animate={{ opacity: 1, scaleY: 1 }}
              style={{ transformBox: "fill-box", transformOrigin: "bottom center" }}
              transition={{ duration: 0.42, delay: 0.35, ease: EASE_STATELY }}
            />
          ))}

          {/* Stage 1B — Tier 3: Spandrel hollow facets (0.515s) */}
          {OBSIDIAN_SPANDREL_FACETS.map((d, i) => (
            <motion.path
              key={`sp-${i}`}
              d={d}
              fill="#14120E"
              fillOpacity="0.88"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.42, delay: 0.515, ease: EASE_STATELY }}
            />
          ))}

          {/* Stage 1B — Tier 1: Lower pillar strips (0.405s) */}
          {OBSIDIAN_PILLAR_STRIPS.map((f, i) => (
            <motion.path
              key={`low-${i}`}
              d={f.d}
              fill={f.fill.replace("#obsidian-", "#obsidian-intro-")}
              fillOpacity="0.92"
              initial={{ opacity: 0, scaleY: 0.92 }}
              animate={{ opacity: 1, scaleY: 1 }}
              style={{ transformBox: "fill-box", transformOrigin: "bottom center" }}
              transition={{ duration: 0.44, delay: 0.405, ease: EASE_STATELY }}
            />
          ))}

          {/* Stage 1B — Tier 2: Chamfered gold pillar facets (0.46s) */}
          {OBSIDIAN_PILLAR_FACETS.map((f, i) => (
            <motion.path
              key={`pil-${i}`}
              d={f.d}
              fill={f.fill.replace("#obsidian-", "#obsidian-intro-")}
              initial={{ opacity: 0, scaleY: 0.94 }}
              animate={{ opacity: 1, scaleY: 1 }}
              style={{ transformBox: "fill-box", transformOrigin: "bottom center" }}
              transition={{ duration: 0.44, delay: 0.46, ease: EASE_STATELY }}
            />
          ))}

          {/* Stage 1B — Tier 4 (shoulders 0.57s) & Tier 5 (apex 0.625s) */}
          {OBSIDIAN_CROWN_FACETS.map((f, i) => (
            <motion.path
              key={`crn-${i}`}
              d={f.d}
              fill={f.fill.replace("#obsidian-", "#obsidian-intro-")}
              initial={{ opacity: 0, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
              transition={{
                duration: i === 2 ? 0.32 : 0.38,
                delay: i === 2 ? 0.625 : 0.57,
                ease: EASE_STATELY,
              }}
            />
          ))}

          {/* Phase 2 — Slow 900ms In-Mask Champagne-Gold Specular Sweep (0.95s -> 1.85s) */}
          <g clipPath="url(#obsidian-arch-facets-clip)" pointerEvents="none">
            <motion.rect
              x={-60}
              y={-15}
              width="36"
              height="150"
              fill="url(#obsidian-gold-sheen)"
              style={{ transformOrigin: "50px 60px", rotate: -22 }}
              initial={{ x: -60, opacity: 0 }}
              animate={{ x: 145, opacity: [0, 0.88, 0.88, 0] }}
              transition={{
                duration: 0.9,
                delay: 0.95,
                times: [0, 0.22, 0.78, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          </g>

          {/* Stage 1A — Fine Architectural Blueprint Trace (0.00s -> 0.45s) */}
          <motion.path
            d={OBSIDIAN_BASE_LINE}
            stroke="#C5A059"
            strokeWidth="1.6"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 0.95 }}
            transition={{ duration: 0.3, ease: EASE_STATELY }}
          />
          {OBSIDIAN_WIREFRAME_PATHS.map((d, i) => (
            <motion.path
              key={`wire-${i}`}
              d={d}
              stroke="#C5A059"
              strokeOpacity={i === 0 ? 0.92 : 0.72}
              strokeWidth={i === 0 ? 1.85 : 1.15}
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1, stroke: "#D4AF37" }}
              transition={{
                pathLength: {
                  duration: i === 0 ? 0.42 : 0.36,
                  delay: i === 0 ? 0 : 0.04 + (i % 3) * 0.025,
                  ease: EASE_STATELY,
                },
                opacity: {
                  duration: 0.28,
                  delay: i === 0 ? 0 : 0.04 + (i % 3) * 0.025,
                  ease: EASE_STATELY,
                },
                stroke: {
                  duration: 0.5,
                  delay: 0.45,
                  ease: EASE_STATELY,
                },
              }}
            />
          ))}
        </motion.svg>
      </div>
    </div>
  );
};
