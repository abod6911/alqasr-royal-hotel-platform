import { useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { QrCodeCanvas } from "../../components/QrCodeCanvas";
import { STAFF_ROLE_CONFIG, STAFF_ROLE_ORDER } from "../../config/staffRoles";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { buildWifiQrPayload, copyToClipboard } from "../../utils/wifi";
import type { StaffRole } from "../../types/hotel";

interface QrCodeStudioProps {
  role: StaffRole;
}

type StudioMode = "rooms" | "wifi" | "portals";

interface BrandedCardOptions {
  fileName: string;
  qrValue: string;
  logoText: string;
  hotelName: string;
  badgeText: string;
  titleText: string;
  subtitleText: string;
  footerAr: string;
  footerEn: string;
  wifiLine?: string;
}

async function downloadBrandedQrCard(opts: BrandedCardOptions): Promise<void> {
  const width = 900;
  const height = 1200;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Luxury ivory background
  ctx.fillStyle = "#FAF8F3";
  ctx.fillRect(0, 0, width, height);

  // Outer gold border
  ctx.strokeStyle = "#C6A45C";
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Inner hairline frame
  ctx.strokeStyle = "rgba(20, 20, 22, 0.12)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(58, 58, width - 116, height - 116);

  // Monogram & Hotel Name
  ctx.textAlign = "center";
  ctx.fillStyle = "#A67C2E";
  ctx.font = "700 48px Georgia, serif";
  ctx.fillText(opts.logoText.toUpperCase(), width / 2, 152);

  ctx.fillStyle = "#141416";
  ctx.font = "600 28px 'IBM Plex Sans Arabic', 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(opts.hotelName, width / 2, 202);

  // Gold divider rule
  ctx.strokeStyle = "#C6A45C";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 90, 236);
  ctx.lineTo(width / 2 + 90, 236);
  ctx.stroke();

  // Badge pill
  ctx.fillStyle = "#141416";
  const pillW = 360;
  const pillH = 56;
  const pillX = (width - pillW) / 2;
  const pillY = 272;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 28);
  ctx.fill();

  ctx.fillStyle = "#F5F3EE";
  ctx.font = "700 26px 'Plus Jakarta Sans', 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillText(opts.badgeText, width / 2, pillY + 38);

  // Title & Subtitle
  ctx.fillStyle = "#141416";
  ctx.font = "700 34px 'IBM Plex Sans Arabic', 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(opts.titleText, width / 2, 392);

  if (opts.subtitleText) {
    ctx.fillStyle = "#52525B";
    ctx.font = "500 22px 'IBM Plex Sans Arabic', 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(opts.subtitleText, width / 2, 434);
  }

  // White QR container
  const qrBoxSize = 480;
  const qrBoxX = (width - qrBoxSize) / 2;
  const qrBoxY = 474;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 32);
  ctx.fill();
  ctx.strokeStyle = "rgba(20, 20, 22, 0.10)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Render QR code
  const qrDataUrl = await QRCode.toDataURL(opts.qrValue, {
    width: 420,
    margin: 2,
    color: { dark: "#141416", light: "#FFFFFF" },
  });
  const qrImg = new Image();
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error("QR load failed"));
    qrImg.src = qrDataUrl;
  });
  ctx.drawImage(qrImg, qrBoxX + 30, qrBoxY + 30, 420, 420);

  // Footer instructions
  ctx.fillStyle = "#141416";
  ctx.font = "700 28px 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillText(opts.footerAr, width / 2, 1020);

  ctx.fillStyle = "#52525B";
  ctx.font = "500 20px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(opts.footerEn, width / 2, 1060);

  if (opts.wifiLine) {
    ctx.fillStyle = "#EFEFED";
    ctx.beginPath();
    ctx.roundRect(140, 1090, width - 280, 46, 14);
    ctx.fill();
    ctx.fillStyle = "#141416";
    ctx.font = "600 18px monospace";
    ctx.fillText(opts.wifiLine, width / 2, 1120);
  }

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = opts.fileName;
  link.click();
}

export function QrCodeStudio({ role }: QrCodeStudioProps) {
  const { state, dataMode } = useHotelStore();
  const isSupabaseMode = dataMode === "supabase";
  const { lang, loc, t } = useLanguage();
  const isAr = lang === "ar";
  const isManager = role === "manager";
  const hasWifiCredentials = Boolean(
    state.settings.wifiSsid && state.settings.wifiPassword
  );

  const [mode, setMode] = useState<StudioMode>("rooms");
  const [floorFilter, setFloorFilter] = useState<number | "all">("all");
  const [query, setQuery] = useState("");
  const [includeWifiOnCard, setIncludeWifiOnCard] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const hotelName = loc(state.settings.hotelName);
  const wifiPayload = buildWifiQrPayload(
    state.settings.wifiSsid,
    state.settings.wifiPassword
  );

  const floors = useMemo(() => {
    return Array.from(new Set(state.rooms.map((r) => r.floor))).sort((a, b) => a - b);
  }, [state.rooms]);

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.rooms.filter((r) => {
      if (floorFilter !== "all" && r.floor !== floorFilter) return false;
      if (!q) return true;
      const cat = state.categories.find((c) => c.id === r.categoryId);
      return (
        r.roomNumber.toLowerCase().includes(q) ||
        (cat ? loc(cat.name).toLowerCase().includes(q) : false)
      );
    });
  }, [state.rooms, state.categories, floorFilter, query, loc]);

  const copyLink = async (id: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    }
  };

  const handleDownloadRoom = async (roomNumber: string, categoryName: string) => {
    setDownloadingId(`room-${roomNumber}`);
    try {
      await downloadBrandedQrCard({
        fileName: `room-${roomNumber}-qr-card.png`,
        qrValue: `${origin}/room/${roomNumber}`,
        logoText: state.settings.logoText,
        hotelName,
        badgeText: `ROOM ${roomNumber}`,
        titleText: categoryName,
        subtitleText: `${hotelName} • #${roomNumber}`,
        footerAr: "امسح الرمز لخدمات الغرفة الذكية",
        footerEn: "Scan for Digital Suite Services",
        wifiLine: includeWifiOnCard
          ? `Wi-Fi: ${state.settings.wifiSsid}  |  Pass: ${state.settings.wifiPassword}`
          : undefined,
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadWifi = async () => {
    setDownloadingId("wifi");
    try {
      await downloadBrandedQrCard({
        fileName: `${state.settings.logoText.toLowerCase()}-wifi-qr-card.png`,
        qrValue: wifiPayload,
        logoText: state.settings.logoText,
        hotelName,
        badgeText: "GUEST WI-FI",
        titleText: state.settings.wifiSsid,
        subtitleText: `Password: ${state.settings.wifiPassword}`,
        footerAr: "امسح الرمز للاتصال بالإنترنت فوراً",
        footerEn: "Scan with Camera to Join Wi-Fi",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadPortal = async (roleKey: StaffRole) => {
    const cfg = STAFF_ROLE_CONFIG[roleKey];
    setDownloadingId(`portal-${roleKey}`);
    try {
      await downloadBrandedQrCard({
        fileName: `portal-${roleKey}-qr-card.png`,
        qrValue: `${origin}${cfg.route}`,
        logoText: state.settings.logoText,
        hotelName,
        badgeText: cfg.en.toUpperCase(),
        titleText: cfg.ar,
        subtitleText: cfg.route,
        footerAr: "بوابة موظفين معزولة — امسح للدخول",
        footerEn: "Isolated Staff Portal — Auth Required",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Studio Controls Header (Hidden when printing) */}
      <section className="print-hidden surface-card squircle-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode("rooms")}
            className={`btn-tactile inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold ${
              mode === "rooms" ? "btn-primary shadow-xs" : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
            }`}
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>{isAr ? "بطاقات الغرف" : "Room QR Cards"}</span>
          </button>

          <button
            type="button"
            onClick={() => setMode("wifi")}
            className={`btn-tactile inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold ${
              mode === "wifi" ? "btn-primary shadow-xs" : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>{isAr ? "QR الواي فاي" : "Hotel Wi-Fi QR"}</span>
          </button>

          {isManager && (
            <button
              type="button"
              onClick={() => setMode("portals")}
              className={`btn-tactile inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold ${
                mode === "portals" ? "btn-primary shadow-xs" : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{isAr ? "QR بوابات الأقسام" : "Staff Portal QRs"}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "rooms" && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={includeWifiOnCard}
                onChange={(e) => setIncludeWifiOnCard(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
              />
              <span>{isAr ? "إظهار Wi-Fi بالبطاقة" : "Show Wi-Fi on Card"}</span>
            </label>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{isAr ? "طباعة البطاقات (A4)" : "Print Cards (A4)"}</span>
          </button>
        </div>
      </section>

      {/* ROOMS MODE */}
      {mode === "rooms" && (
        <div className="space-y-4">
          {isSupabaseMode && (
            <div className="print-hidden rounded-[14px] border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-200">
              {t("qr.staticRoomNote")}
            </div>
          )}
          <div className="print-hidden flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFloorFilter("all")}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  floorFilter === "all"
                    ? "btn-primary"
                    : "surface-card text-[var(--text-secondary)]"
                }`}
              >
                {isAr ? "كل الطوابق" : "All Floors"} ({state.rooms.length})
              </button>
              {floors.map((fl) => (
                <button
                  key={fl}
                  type="button"
                  onClick={() => setFloorFilter(fl)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    floorFilter === fl
                      ? "btn-primary"
                      : "surface-card text-[var(--text-secondary)]"
                  }`}
                >
                  {isAr ? `الطابق ${fl}` : `Floor ${fl}`}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isAr ? "ابحث برقم الغرفة..." : "Search room #..."}
                className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1.5 ps-8 pe-3 text-xs outline-none"
              />
            </div>
          </div>

          <div className="qr-print-sheet grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRooms.map((room) => {
              const cat = state.categories.find((c) => c.id === room.categoryId);
              const catName = cat ? loc(cat.name) : "";
              const roomUrl = `${origin}/room/${room.roomNumber}`;
              const id = `room-${room.roomNumber}`;
              const isCopied = copiedId === id;
              const isDownloading = downloadingId === id;

              return (
                <article
                  key={room.id}
                  className="qr-print-card surface-card squircle-lg flex flex-col items-center p-5 text-center"
                >
                  <div className="w-full rounded-[18px] border border-[#C6A45C]/45 bg-[#FAF8F3] p-4 text-[#141416]">
                    <span className="font-editorial text-lg font-bold tracking-widest text-[#A67C2E]">
                      {state.settings.logoText}
                    </span>
                    <p className="text-[11px] font-semibold text-[#52525B]">{hotelName}</p>

                    <div className="mx-auto my-2.5 h-px w-14 bg-[#C6A45C]" />

                    <span className="inline-block rounded-full bg-[#141416] px-3.5 py-1 font-mono text-xs font-bold text-white">
                      {isAr ? `غرفة ${room.roomNumber}` : `ROOM ${room.roomNumber}`}
                    </span>
                    <p className="mt-1.5 truncate text-xs font-bold">{catName}</p>

                    <div className="mt-3 flex justify-center">
                      <QrCodeCanvas value={roomUrl} size={148} />
                    </div>

                    <p className="mt-2.5 text-[11px] font-bold">
                      {isAr ? "امسح الرمز لخدمات الغرفة" : "Scan for Suite Services"}
                    </p>

                    {includeWifiOnCard && (
                      <div className="mt-2 rounded-[10px] bg-black/5 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-[#141416]" dir="ltr">
                        Wi-Fi: {state.settings.wifiSsid} • {state.settings.wifiPassword}
                      </div>
                    )}
                  </div>

                  <div className="print-hidden mt-3 flex w-full items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isDownloading}
                      onClick={() => handleDownloadRoom(room.roomNumber, catName)}
                      className="btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-[11px] py-2 text-[11px] font-bold disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{isDownloading ? "..." : isAr ? "تحميل بطاقة PNG" : "Download PNG"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copyLink(id, roomUrl)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      title={isAr ? "نسخ الرابط" : "Copy link"}
                    >
                      {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <a
                      href={`/room/${room.roomNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      title={isAr ? "معاينة" : "Preview"}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* MASTER WI-FI QR MODE */}
      {mode === "wifi" && (
        <div className="mx-auto max-w-md space-y-3">
          {isSupabaseMode && !hasWifiCredentials && (
            <div className="rounded-[14px] border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-200">
              {t("qr.wifiPrivateNote")}
            </div>
          )}
          <article className="qr-print-card surface-card squircle-lg p-5 text-center">
            <div className="rounded-[22px] border border-[#C6A45C]/50 bg-[#FAF8F3] p-6 text-[#141416]">
              <span className="font-editorial text-2xl font-bold tracking-widest text-[#A67C2E]">
                {state.settings.logoText}
              </span>
              <p className="text-xs font-semibold text-[#52525B]">{hotelName}</p>
              <div className="mx-auto my-3 h-px w-16 bg-[#C6A45C]" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] px-4 py-1 text-xs font-bold text-white">
                <Wifi className="h-3.5 w-3.5" />
                <span>GUEST WI-FI</span>
              </span>

              <div className="mt-4 flex justify-center">
                <QrCodeCanvas value={wifiPayload} size={200} />
              </div>

              <div className="mt-4 rounded-[14px] bg-black/5 p-3 font-mono text-xs" dir="ltr">
                <p className="font-bold">{state.settings.wifiSsid}</p>
                <p className="mt-0.5 text-[#52525B]">{state.settings.wifiPassword}</p>
              </div>
              <p className="mt-3 text-xs font-bold">
                {isAr ? "امسح الرمز للاتصال الفوري بالإنترنت" : "Scan with camera to join Wi-Fi"}
              </p>
            </div>

            <div className="print-hidden mt-4 flex gap-2">
              <button
                type="button"
                disabled={downloadingId === "wifi"}
                onClick={handleDownloadWifi}
                className="btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-xs font-bold"
              >
                <Download className="h-4 w-4" />
                <span>{isAr ? "تحميل بطاقة Wi-Fi" : "Download Wi-Fi Card"}</span>
              </button>
              <button
                type="button"
                onClick={() => copyLink("wifi", state.settings.wifiPassword)}
                className="inline-flex items-center gap-1.5 rounded-[12px] border border-[var(--border-strong)] px-3.5 py-2.5 text-xs font-semibold"
              >
                {copiedId === "wifi" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{isAr ? "نسخ" : "Copy"}</span>
              </button>
            </div>
          </article>
        </div>
      )}

      {/* STAFF PORTAL QR CODES (Manager Only) */}
      {mode === "portals" && isManager && (
        <div className="qr-print-sheet grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STAFF_ROLE_ORDER.map((roleKey) => {
            const cfg = STAFF_ROLE_CONFIG[roleKey];
            const portalUrl = `${origin}${cfg.route}`;
            const id = `portal-${roleKey}`;
            const isCopied = copiedId === id;

            return (
              <article
                key={roleKey}
                className="qr-print-card surface-card squircle-lg flex flex-col items-center p-5 text-center"
              >
                <div className="w-full rounded-[18px] border border-[#C6A45C]/45 bg-[#FAF8F3] p-4 text-[#141416]">
                  <span className="font-editorial text-lg font-bold tracking-widest text-[#A67C2E]">
                    {state.settings.logoText}
                  </span>
                  <div className="mx-auto my-2 h-px w-12 bg-[#C6A45C]" />
                  <span className="inline-block rounded-full bg-[#141416] px-3 py-1 text-[11px] font-bold text-white">
                    {isAr ? cfg.ar : cfg.en}
                  </span>
                  <p className="mt-1 font-mono text-[11px] font-semibold text-[#52525B]" dir="ltr">
                    {cfg.route}
                  </p>
                  <div className="mt-3 flex justify-center">
                    <QrCodeCanvas value={portalUrl} size={140} />
                  </div>
                  <p className="mt-2 text-[10px] font-bold text-[#52525B]">
                    {isSupabaseMode
                      ? isAr
                        ? "يتطلب تسجيل دخول الموظف (بريد وكلمة مرور)"
                        : "Staff Email Sign-In Required"
                      : isAr
                      ? "يتطلب رمز القسم السري"
                      : "Protected by Department PIN"}
                  </p>
                </div>

                <div className="print-hidden mt-3 flex w-full items-center gap-1.5">
                  <button
                    type="button"
                    disabled={downloadingId === id}
                    onClick={() => handleDownloadPortal(roleKey)}
                    className="btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-[11px] py-2 text-[11px] font-bold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isAr ? "تحميل PNG" : "Download"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyLink(id, portalUrl)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)]"
                  >
                    {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  <a
                    href={cfg.route}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
