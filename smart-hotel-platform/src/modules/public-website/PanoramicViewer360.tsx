import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCw, X, ZoomIn, ZoomOut } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type { RoomCategory } from "../../types/hotel";

interface PanoramicViewer360Props {
  category: RoomCategory | null;
  onClose: () => void;
}

const PRESET_PALETTES: Record<
  RoomCategory["panoramaPreset"],
  {
    wallTop: string;
    wallBottom: string;
    accent: string;
    floor: string;
    skyTop: string;
    skyBottom: string;
  }
> = {
  "royal-suite": {
    wallTop: "#1C1B20",
    wallBottom: "#2C2930",
    accent: "#D4AF37",
    floor: "#3A2F26",
    skyTop: "#121C33",
    skyBottom: "#E39B6D",
  },
  "executive-king": {
    wallTop: "#EAE6DF",
    wallBottom: "#D9D2C7",
    accent: "#A67C2E",
    floor: "#6F5946",
    skyTop: "#4E7EA8",
    skyBottom: "#D9E7F2",
  },
  "deluxe-twin": {
    wallTop: "#EFECE6",
    wallBottom: "#E2DDD3",
    accent: "#5A6570",
    floor: "#7C6855",
    skyTop: "#5C89B5",
    skyBottom: "#E2ECF5",
  },
  "family-residence": {
    wallTop: "#F2EFE9",
    wallBottom: "#E3DDD2",
    accent: "#B0843B",
    floor: "#8A6D53",
    skyTop: "#3A6B9C",
    skyBottom: "#D2E3F0",
  },
};

/**
 * Generates an equirectangular 2048x1024 architectural luxury suite panorama
 * directly on an offscreen canvas so 360° drag/zoom runs at 60fps with zero
 * network/CORS dependency.
 */
function buildEquirectangularTexture(
  preset: RoomCategory["panoramaPreset"]
): HTMLCanvasElement {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const p = PRESET_PALETTES[preset];

  // Ceiling + Upper Wall + Lower Wall
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  wallGrad.addColorStop(0, p.wallTop);
  wallGrad.addColorStop(1, p.wallBottom);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h * 0.62);

  // Hardwood / Marble Floor
  const floorGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
  floorGrad.addColorStop(0, p.floor);
  floorGrad.addColorStop(1, "#181411");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Subtle floor planks / marble lines
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 2;
  for (let x = 0; x < w; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, h * 0.62);
    ctx.lineTo(x + (x - w / 2) * 0.4, h);
    ctx.stroke();
  }

  // Architectural Panelling around the 360° room
  ctx.strokeStyle = "rgba(255,255,255,0.09)";
  ctx.lineWidth = 3;
  for (let x = 40; x < w; x += 256) {
    ctx.strokeRect(x, 190, 210, 380);
  }

  // Panoramic Skyline Window (0° - 110° view)
  const skyGrad = ctx.createLinearGradient(0, 170, 0, 620);
  skyGrad.addColorStop(0, p.skyTop);
  skyGrad.addColorStop(1, p.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(140, 180, 620, 440);

  // City skyline silhouette inside window
  ctx.fillStyle = "rgba(18, 22, 30, 0.55)";
  const towers = [40, 90, 65, 130, 80, 150, 70, 110, 60, 95, 50];
  towers.forEach((th, idx) => {
    ctx.fillRect(150 + idx * 55, 620 - th, 46, th);
  });

  // Window mullions
  ctx.strokeStyle = "#1E1E22";
  ctx.lineWidth = 10;
  ctx.strokeRect(140, 180, 620, 440);
  ctx.beginPath();
  ctx.moveTo(346, 180);
  ctx.lineTo(346, 620);
  ctx.moveTo(553, 180);
  ctx.lineTo(553, 620);
  ctx.stroke();

  // Signature King Bed Headboard Wall (150° - 240° view)
  ctx.fillStyle = p.accent;
  ctx.fillRect(960, 300, 420, 260);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fillRect(995, 450, 350, 185);
  // Pillows
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(1015, 420, 145, 55);
  ctx.fillRect(1180, 420, 145, 55);
  // Warm bedside pendant glow
  [930, 1410].forEach((lx) => {
    const glow = ctx.createRadialGradient(lx, 360, 8, lx, 360, 95);
    glow.addColorStop(0, "rgba(255, 224, 150, 0.85)");
    glow.addColorStop(1, "rgba(255, 224, 150, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, 360, 95, 0, Math.PI * 2);
    ctx.fill();
  });

  // Lounge Sofa & Marble Coffee Table (270° - 330° view)
  ctx.fillStyle = "rgba(240, 236, 228, 0.85)";
  ctx.fillRect(1580, 470, 310, 140);
  ctx.fillStyle = p.accent;
  ctx.fillRect(1640, 635, 190, 40);

  // Framed Artwork on Wall
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(1660, 230, 150, 190);
  ctx.fillStyle = "rgba(212, 175, 55, 0.18)";
  ctx.fillRect(1663, 233, 144, 184);

  return canvas;
}

export function PanoramicViewer360({
  category,
  onClose,
}: PanoramicViewer360Props) {
  const { loc, lang } = useLanguage();
  const isAr = lang === "ar";

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textureRef = useRef<HTMLCanvasElement | null>(null);
  const yawRef = useRef<number>(0);
  const pitchRef = useRef<number>(0);
  const zoomRef = useRef<number>(1);
  const draggingRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const [autoRotate, setAutoRotate] = useState(true);
  const [zoomUi, setZoomUi] = useState(1);

  useEffect(() => {
    if (!category) return;
    textureRef.current = buildEquirectangularTexture(category.panoramaPreset);
    yawRef.current = 45;
    pitchRef.current = 0;
    zoomRef.current = 1;
    setZoomUi(1);
  }, [category]);

  useEffect(() => {
    if (!category) return;
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      const tex = textureRef.current;
      if (canvas && tex) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          if (autoRotate && !draggingRef.current.active) {
            yawRef.current = (yawRef.current + 0.14) % 360;
          }

          const cw = canvas.width;
          const ch = canvas.height;
          const fovWidth = (tex.width * 0.42) / zoomRef.current;
          const fovHeight = (tex.height * 0.65) / zoomRef.current;

          const centerX = (((yawRef.current % 360) + 360) % 360) / 360 * tex.width;
          const clampedPitch = Math.max(-28, Math.min(28, pitchRef.current));
          const centerY = tex.height * 0.5 + (clampedPitch / 90) * (tex.height * 0.35);

          const sx = centerX - fovWidth / 2;
          const sy = Math.max(0, Math.min(tex.height - fovHeight, centerY - fovHeight / 2));

          ctx.clearRect(0, 0, cw, ch);

          // Wrap horizontally across 360° seam
          if (sx < 0) {
            const leftPart = -sx;
            const rightPart = fovWidth - leftPart;
            const leftDestW = (leftPart / fovWidth) * cw;
            ctx.drawImage(
              tex,
              tex.width - leftPart,
              sy,
              leftPart,
              fovHeight,
              0,
              0,
              leftDestW,
              ch
            );
            ctx.drawImage(
              tex,
              0,
              sy,
              rightPart,
              fovHeight,
              leftDestW,
              0,
              cw - leftDestW,
              ch
            );
          } else if (sx + fovWidth > tex.width) {
            const firstPart = tex.width - sx;
            const wrapPart = fovWidth - firstPart;
            const firstDestW = (firstPart / fovWidth) * cw;
            ctx.drawImage(
              tex,
              sx,
              sy,
              firstPart,
              fovHeight,
              0,
              0,
              firstDestW,
              ch
            );
            ctx.drawImage(
              tex,
              0,
              sy,
              wrapPart,
              fovHeight,
              firstDestW,
              0,
              cw - firstDestW,
              ch
            );
          } else {
            ctx.drawImage(tex, sx, sy, fovWidth, fovHeight, 0, 0, cw, ch);
          }
        }
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [category, autoRotate]);

  if (!category) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.x;
    const dy = e.clientY - draggingRef.current.y;
    draggingRef.current.x = e.clientX;
    draggingRef.current.y = e.clientY;
    yawRef.current -= dx * 0.25;
    pitchRef.current = Math.max(-28, Math.min(28, pitchRef.current - dy * 0.18));
  };

  const handlePointerUp = () => {
    draggingRef.current.active = false;
  };

  const adjustZoom = (delta: number) => {
    const next = Math.max(0.85, Math.min(1.9, zoomRef.current + delta));
    zoomRef.current = next;
    setZoomUi(Number(next.toFixed(2)));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6">
      <div className="surface-elevated squircle-lg w-full max-w-4xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <RotateCw className="h-4 w-4 text-[var(--accent-gold)]" />
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {loc(category.panoramaTitle)}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isAr
                  ? "اسحب بالماوس أو اللمس للاستكشاف 360°"
                  : "Drag with mouse or touch to explore 360°"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative bg-black">
          <canvas
            ref={canvasRef}
            width={1024}
            height={540}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={(e) => {
              e.preventDefault();
              adjustZoom(e.deltaY < 0 ? 0.1 : -0.1);
            }}
            className="block h-[340px] w-full cursor-grab touch-none active:cursor-grabbing sm:h-[460px]"
          />

          {/* Overlay Controls */}
          <div className="absolute bottom-4 inset-x-4 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-black/60 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md">
              360° Interactive • {Math.round(zoomUi * 100)}%
            </span>

            <div className="flex items-center gap-1.5 rounded-full bg-black/60 p-1 backdrop-blur-md">
              <button
                type="button"
                onClick={() => adjustZoom(-0.15)}
                className="rounded-full p-2 text-white hover:bg-white/15"
                aria-label="Zoom Out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => adjustZoom(0.15)}
                className="rounded-full p-2 text-white hover:bg-white/15"
                aria-label="Zoom In"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white"
              >
                {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{autoRotate ? (isAr ? "إيقاف" : "Pause") : isAr ? "دوران" : "Rotate"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
