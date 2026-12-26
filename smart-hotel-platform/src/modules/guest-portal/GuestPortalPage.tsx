import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Bell,
  CheckCircle2,
  Clock,
  Compass,
  ConciergeBell,
  Crown,
  Headphones,
  Home,
  UtensilsCrossed,
  Wifi,
  Wrench,
} from "lucide-react";
import { ThemeToggleButton } from "../../components/ThemeToggleButton";
import { useFeatureFlags } from "../../contexts/FeatureFlagsContext";
import { useHotelStore, type SubmitRequestOutcome } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { SUPPORTED_LANGUAGES } from "../../i18n/translations";
import type {
  MenuCategoryKey,
  OrderCartLine,
  RequestDepartment,
  UpsellOffer,
} from "../../types/hotel";
import { ConciergeInfoTab } from "./ConciergeInfoTab";
import { HybridSupportSheet } from "./HybridSupportSheet";
import { LiveRequestTracker } from "./LiveRequestTracker";
import { QuickRequestsAndMaintenance } from "./QuickRequestsAndMaintenance";
import { RoomPinModal } from "./RoomPinModal";
import { RoomServiceMenu, type BuffetCartRequest } from "./RoomServiceMenu";
import { TimeAwareHero } from "./TimeAwareHero";
import { UpsellsHub } from "./UpsellsHub";
import { WifiQuickCard } from "./WifiQuickCard";

type GuestSection =
  | "home"
  | "dining"
  | "services"
  | "maintenance"
  | "upgrades"
  | "wifi"
  | "orders"
  | "guide";

const VALID_SECTIONS = new Set<GuestSection>([
  "home",
  "dining",
  "services",
  "maintenance",
  "upgrades",
  "wifi",
  "orders",
  "guide",
]);

function resolveUpsellDepartment(offer: UpsellOffer): RequestDepartment {
  if (offer.id === "up-laundry" || offer.id === "up-occasion-decor") {
    return "housekeeping";
  }
  return "reception";
}

export function GuestPortalPage() {
  const { roomNumber = "204", section } = useParams();
  const navigate = useNavigate();
  const { state, submitRequest } = useHotelStore();
  const { isEnabled } = useFeatureFlags();
  const { lang, setLang, t, loc } = useLanguage();
  const isAr = lang === "ar";

  const activeSection: GuestSection =
    section && VALID_SECTIONS.has(section as GuestSection)
      ? (section as GuestSection)
      : "home";

  const [diningInitialCategory, setDiningInitialCategory] = useState<
    MenuCategoryKey | "buffet" | "all" | undefined
  >(undefined);
  const [toast, setToast] = useState<{ msg: string; kind: "success" | "error" } | null>(
    null
  );
  const [supportOpen, setSupportOpen] = useState(false);
  const [pinVerified, setPinVerified] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const exactRoom = useMemo(() => {
    const normalized = roomNumber.trim().toLowerCase();
    return state.rooms.find((r) => r.roomNumber.toLowerCase() === normalized) ?? null;
  }, [state.rooms, roomNumber]);

  const room = exactRoom;

  const category = useMemo(() => {
    if (!room) return undefined;
    return state.categories.find((c) => c.id === room.categoryId);
  }, [state.categories, room]);

  const roomRequests = useMemo(() => {
    if (!room) return [];
    return state.requests.filter((req) => req.roomNumber === room.roomNumber);
  }, [state.requests, room]);

  const activeOrdersCount = useMemo(() => {
    return roomRequests.filter(
      (req) =>
        req.status !== "completed" &&
        req.status !== "approved" &&
        req.status !== "declined"
    ).length;
  }, [roomRequests]);

  const showUpsells = isEnabled("enableUpsellsModule");

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeSection]);

  useEffect(() => {
    if (room && activeSection === "upgrades" && !showUpsells) {
      navigate(`/room/${room.roomNumber}`, { replace: true });
    }
  }, [activeSection, showUpsells, room, navigate]);

  const goSection = (next: GuestSection) => {
    if (!room) return;
    if (next === "home") {
      navigate(`/room/${room.roomNumber}`);
    } else {
      navigate(`/room/${room.roomNumber}/${next}`);
    }
  };

  const requirePinCheck =
    (isEnabled("enableRoomPinSecurity") || state.settings.requirePinForPaidOrders) &&
    !pinVerified;

  const showToast = (msg: string, kind: "success" | "error" = "success") => {
    setToast({ msg, kind });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 3200);
  };

  const handleOutcomeError = (outcome: SubmitRequestOutcome) => {
    if (outcome.ok) return;
    if (outcome.errorCode === "rate_limit_burst") {
      showToast(
        t("security.rateBurst").replace("{s}", String(outcome.retryAfterSeconds ?? 15)),
        "error"
      );
    } else if (outcome.errorCode === "rate_limit_duplicate") {
      showToast(
        t("security.rateDuplicate").replace(
          "{s}",
          String(outcome.retryAfterSeconds ?? 10)
        ),
        "error"
      );
    } else if (outcome.errorCode === "out_of_stock") {
      showToast(t("security.outOfStock"), "error");
    }
  };

  const guardPaidAction = (action: () => void) => {
    if (requirePinCheck) {
      setPendingAction(() => action);
      setPinModalOpen(true);
      return;
    }
    action();
  };

  const handlePlaceOrder = (
    lines: OrderCartLine[],
    _total: number,
    buffetBooking?: BuffetCartRequest | null
  ): boolean => {
    if (requirePinCheck) {
      setPendingAction(() => () => handlePlaceOrderVerified(lines, buffetBooking));
      setPinModalOpen(true);
      return false;
    }
    return handlePlaceOrderVerified(lines, buffetBooking);
  };

  const handlePlaceOrderVerified = (
    lines: OrderCartLine[],
    buffetBooking?: BuffetCartRequest | null
  ): boolean => {
    if (!room) return false;
    let allOk = true;

    if (buffetBooking) {
      const modeAr =
        buffetBooking.mode === "table" ? "حجز طاولة في البوفيه" : "توصيل إفطار للغرفة";
      const modeEn =
        buffetBooking.mode === "table" ? "Buffet Table Booking" : "In-Room Breakfast Tray";
      const notePart = buffetBooking.note ? ` — ${buffetBooking.note}` : "";

      const buffetOutcome = submitRequest({
        roomNumber: room.roomNumber,
        kind: "room_service",
        department: "kitchen",
        title: {
          ar: `${modeAr} (${buffetBooking.guests})`,
          en: `${modeEn} (${buffetBooking.guests})`,
          fr: `Buffet (${buffetBooking.guests})`,
          tr: `Büfe (${buffetBooking.guests})`,
        },
        originalLang: lang,
        originalText: `${modeEn} — ${buffetBooking.guests} guests at ${buffetBooking.time}${notePart}`,
        amount: buffetBooking.amount > 0 ? buffetBooking.amount : undefined,
      });

      if (!buffetOutcome.ok) {
        handleOutcomeError(buffetOutcome);
        allOk = false;
      }
    }

    if (lines.length > 0 && allOk) {
      const summary = lines
        .map((l) => `${loc(l.name)} × ${l.quantity}${l.notes ? ` (${l.notes})` : ""}`)
        .join("، ");
      const foodOutcome = submitRequest({
        roomNumber: room.roomNumber,
        kind: "room_service",
        department: "kitchen",
        title: {
          ar: `طلب طعام للغرفة #${room.roomNumber}`,
          en: `Room Service #${room.roomNumber}`,
          fr: `Commande chambre #${room.roomNumber}`,
          tr: `Oda servisi #${room.roomNumber}`,
        },
        originalLang: lang,
        originalText: summary,
        items: lines,
      });

      if (!foodOutcome.ok) {
        handleOutcomeError(foodOutcome);
        allOk = false;
      }
    }

    if (allOk) {
      goSection("orders");
      showToast(t("dining.orderSent"), "success");
    }
    return allOk;
  };

  const handleRequestUpsell = (offer: UpsellOffer) => {
    if (!room) return;
    guardPaidAction(() => {
      const department = resolveUpsellDepartment(offer);
      const outcome = submitRequest({
        roomNumber: room.roomNumber,
        kind: "upsell",
        department,
        title: offer.title,
        originalLang: lang,
        originalText: `${loc(offer.title)} (${offer.price} ${state.settings.currency})`,
        upsellOfferId: offer.id,
        upsellCategory: offer.category,
        amount: offer.price,
      });
      if (!outcome.ok) {
        handleOutcomeError(outcome);
        return;
      }
      goSection("orders");
      showToast(`${t("requests.sentTo")} ${t(`dept.${department}`)}`, "success");
    });
  };

  const sectionTitleMap: Record<Exclude<GuestSection, "home">, string> = {
    dining: t("nav.dining"),
    services: t("guest.servicesHub"),
    maintenance: t("requests.maintTitle"),
    upgrades: t("upsells.title"),
    wifi: t("guest.wifiTitle"),
    orders: t("guest.myOrders"),
    guide: t("nav.concierge"),
  };

  if (!room) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
        <div className="surface-card squircle-lg w-full max-w-md space-y-4 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <BedDouble className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <span className="font-editorial text-sm font-bold tracking-wider text-[var(--accent-gold)]">
              {state.settings.logoText}
            </span>
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              {isAr ? "الغرفة غير موجودة" : "Room Not Found"}
            </h1>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {isAr
                ? `رقم الغرفة "${roomNumber}" غير مسجّل في نظام الفندق. يرجى التحقق من رمز QR أو التواصل مع الاستقبال.`
                : `Room "${roomNumber}" is not registered in our system. Please check your QR code or contact Reception.`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-[14px] py-2.5 text-xs font-bold"
            >
              <Home className="h-3.5 w-3.5" />
              <span>{t("nav.home")}</span>
            </button>
            <a
              href={`tel:${state.settings.phone}`}
              className="btn-tactile inline-flex items-center justify-center gap-1.5 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <Headphones className="h-3.5 w-3.5" />
              <span>{t("dept.reception")}</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  const homeTiles: Array<{
    id: string;
    icon: typeof UtensilsCrossed;
    title: string;
    subtitle: string;
    tint: string;
    onClick: () => void;
  }> = [
    {
      id: "dining",
      icon: UtensilsCrossed,
      title: t("nav.dining"),
      subtitle: t("guest.tileDiningSub"),
      tint: "bg-amber-500/14 text-amber-600 dark:text-amber-400",
      onClick: () => {
        setDiningInitialCategory("all");
        goSection("dining");
      },
    },
    {
      id: "services",
      icon: ConciergeBell,
      title: t("guest.servicesHub"),
      subtitle: t("guest.tileServicesSub"),
      tint: "bg-sky-500/14 text-sky-600 dark:text-sky-400",
      onClick: () => goSection("services"),
    },
    ...(showUpsells
      ? [
          {
            id: "upgrades",
            icon: Crown,
            title: isAr ? "التمديد والترقيات" : "Upgrades",
            subtitle: t("guest.tileUpgradesSub"),
            tint: "bg-[var(--accent-soft)] text-[var(--accent-gold)]",
            onClick: () => goSection("upgrades"),
          },
        ]
      : []),
    {
      id: "maintenance",
      icon: Wrench,
      title: isAr ? "الصيانة" : "Care",
      subtitle: t("guest.tileMaintSub"),
      tint: "bg-orange-500/14 text-orange-600 dark:text-orange-400",
      onClick: () => goSection("maintenance"),
    },
    {
      id: "guide",
      icon: Compass,
      title: isAr ? "القبلة والدليل" : "Qibla & Guide",
      subtitle: t("guest.tileGuideSub"),
      tint: "bg-emerald-500/14 text-emerald-600 dark:text-emerald-400",
      onClick: () => goSection("guide"),
    },
    {
      id: "reception",
      icon: Headphones,
      title: t("dept.reception"),
      subtitle: t("guest.tileReceptionSub"),
      tint: "bg-indigo-500/14 text-indigo-600 dark:text-indigo-400",
      onClick: () => setSupportOpen(true),
    },
  ];

  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] pb-28">
      {/* Clean Sticky Glass Header */}
      <header className="surface-glass sticky top-0 z-30 border-b">
        <div className="mx-auto flex max-w-[480px] items-center justify-between gap-2 px-4 py-3">
          {activeSection === "home" ? (
            <div className="flex min-w-0 items-center gap-2.5">
              {state.settings.logoImageUrl && (
                <img
                  src={state.settings.logoImageUrl}
                  alt={loc(state.settings.hotelName)}
                  className="h-8 w-8 rounded-[10px] object-cover"
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-editorial text-lg font-bold tracking-wider text-[var(--accent-gold)]">
                    {state.settings.logoText}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--text-primary)]">
                    #{room.roomNumber}
                  </span>
                </div>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {loc(state.settings.hotelName)}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => goSection("home")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                aria-label={t("guest.back")}
              >
                <BackIcon className="h-4 w-4" />
              </motion.button>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {sectionTitleMap[activeSection]}
                </h1>
                <p className="font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                  {t("common.room")} #{room.roomNumber}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <ThemeToggleButton compact />
            <div className="flex items-center gap-0.5 rounded-full bg-[var(--bg-muted)] p-0.5">
              {SUPPORTED_LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setLang(item.code)}
                  className={`btn-tactile rounded-full px-2 py-1 text-[10px] font-bold uppercase ${
                    lang === item.code
                      ? "btn-primary shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {item.code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[480px] space-y-4 px-4 pt-4">
        {room.status === "under_maintenance" && (
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="surface-card flex w-full items-center gap-2.5 rounded-[16px] border-amber-500/35 bg-amber-500/10 px-4 py-3 text-start text-xs font-semibold text-amber-800 transition hover:bg-amber-500/15 dark:text-amber-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              {isAr
                ? "الغرفة قيد الصيانة حالياً — للتواصل مع الاستقبال اضغط هنا"
                : "Suite is currently under maintenance — tap to contact reception"}
            </span>
          </button>
        )}

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className={`surface-elevated flex items-center gap-2 rounded-[16px] px-4 py-3 text-xs font-semibold ${
                toast.kind === "error"
                  ? "border-red-500/40 bg-red-500/12 text-red-700 dark:text-red-300"
                  : "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {toast.kind === "error" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{toast.msg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="space-y-4"
          >
            {/* HOME HUB — Calm, Spacious, 5-Star */}
            {activeSection === "home" && (
              <>
                <TimeAwareHero
                  settings={state.settings}
                  roomNumber={room.roomNumber}
                  suiteName={category ? loc(category.name) : undefined}
                  showUpsells={showUpsells}
                  onGoDining={(cat) => {
                    setDiningInitialCategory(cat);
                    goSection("dining");
                  }}
                  onGoUpsells={() => goSection("upgrades")}
                />

                {/* 2 Quick Status Cards */}
                <div className="grid grid-cols-2 gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => goSection("wifi")}
                    className="surface-card squircle-card flex items-center gap-3 p-3.5 text-start transition hover:border-[var(--border-strong)]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--text-primary)]">
                      <Wifi className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-bold text-[var(--text-primary)]">
                        Wi-Fi
                      </span>
                      <span className="block truncate text-[10px] text-[var(--text-muted)]">
                        {t("guest.quickConnect")}
                      </span>
                    </div>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => goSection("orders")}
                    className="surface-card squircle-card flex items-center gap-3 p-3.5 text-start transition hover:border-[var(--border-strong)]"
                  >
                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-emerald-500/14 text-emerald-600 dark:text-emerald-400">
                      <Bell className="h-4 w-4" />
                      {activeOrdersCount > 0 && (
                        <span className="absolute -end-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                          {activeOrdersCount}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-bold text-[var(--text-primary)]">
                        {t("guest.myOrders")}
                      </span>
                      <span className="block truncate text-[10px] text-[var(--text-muted)]">
                        {activeOrdersCount > 0
                          ? `${activeOrdersCount} ${t("guest.activeCount")}`
                          : t("guest.noActiveOrders")}
                      </span>
                    </div>
                  </motion.button>
                </div>

                {/* Dedicated Pages Grid */}
                <div className="grid grid-cols-2 gap-3">
                  {homeTiles.map((tile) => {
                    const Icon = tile.icon;
                    return (
                      <motion.button
                        key={tile.id}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={tile.onClick}
                        className="surface-card squircle-card flex min-h-[118px] flex-col items-start justify-between p-4 text-start transition hover:border-[var(--border-strong)]"
                      >
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-[14px] ${tile.tint}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="mt-3">
                          <span className="block text-sm font-bold text-[var(--text-primary)]">
                            {tile.title}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">
                            {tile.subtitle}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </>
            )}

            {/* DEDICATED PAGE: Dining & Buffet */}
            {activeSection === "dining" && (
              <RoomServiceMenu
                menu={state.menu}
                settings={state.settings}
                initialCategory={diningInitialCategory}
                onPlaceOrder={handlePlaceOrder}
              />
            )}

            {/* DEDICATED PAGE: Suite Services (DND + Quick Requests) */}
            {activeSection === "services" && (
              <QuickRequestsAndMaintenance
                room={room}
                mode="services"
                onFeedback={(msg, kind) => showToast(msg, kind)}
              />
            )}

            {/* DEDICATED PAGE: Maintenance */}
            {activeSection === "maintenance" && (
              <QuickRequestsAndMaintenance
                room={room}
                mode="maintenance"
                onFeedback={(msg, kind) => showToast(msg, kind)}
              />
            )}

            {/* DEDICATED PAGE: Upgrades & Extensions */}
            {activeSection === "upgrades" && showUpsells && (
              <UpsellsHub
                upsells={state.upsells}
                currency={state.settings.currency}
                onRequestUpsell={handleRequestUpsell}
              />
            )}

            {/* DEDICATED PAGE: Wi-Fi & Suite Info */}
            {activeSection === "wifi" && (
              <div className="space-y-4">
                <WifiQuickCard
                  ssid={state.settings.wifiSsid}
                  password={state.settings.wifiPassword}
                  hotelName={loc(state.settings.hotelName)}
                  defaultShowQr
                />

                <section className="surface-card squircle-card grid grid-cols-2 gap-3 p-4">
                  <div className="rounded-[14px] bg-[var(--bg-muted)]/70 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      <BedDouble className="h-3.5 w-3.5" />
                      <span>{t("common.room")}</span>
                    </div>
                    <p className="mt-1 font-mono text-sm font-bold text-[var(--text-primary)]">
                      #{room.roomNumber} • {isAr ? `طابق ${room.floor}` : `Floor ${room.floor}`}
                    </p>
                  </div>
                  <div className="rounded-[14px] bg-[var(--bg-muted)]/70 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{isAr ? "المغادرة" : "Checkout"}</span>
                    </div>
                    <p className="mt-1 font-mono text-sm font-bold text-[var(--text-primary)]">
                      {room.checkOutDate ? `${room.checkOutDate} • ` : ""}12:00 PM
                    </p>
                  </div>
                  {category && (
                    <div className="col-span-2 rounded-[14px] bg-[var(--bg-muted)]/70 p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {isAr ? "نوع الجناح" : "Suite Type"}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">
                        {loc(category.name)}
                      </p>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* DEDICATED PAGE: My Live Orders */}
            {activeSection === "orders" && (
              <LiveRequestTracker requests={roomRequests} />
            )}

            {/* DEDICATED PAGE: Qibla, City Guide, Events & FAQ (Segmented) */}
            {activeSection === "guide" && (
              <ConciergeInfoTab
                roomNumber={room.roomNumber}
                settings={state.settings}
                events={state.events}
                faqs={state.faqs}
                cityGuide={state.cityGuide}
                onFeedback={(msg, kind) => showToast(msg, kind)}
                onOpenBuffet={() => {
                  setDiningInitialCategory("buffet");
                  goSection("dining");
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <HybridSupportSheet
        roomNumber={room.roomNumber}
        settings={state.settings}
        open={supportOpen}
        onOpenChange={setSupportOpen}
        hideFloatingButton={activeSection === "home"}
        onFeedback={(msg, kind) => showToast(msg, kind)}
      />

      <RoomPinModal
        room={room}
        open={pinModalOpen}
        onClose={() => {
          setPinModalOpen(false);
          setPendingAction(null);
        }}
        onVerified={() => {
          setPinVerified(true);
          setPinModalOpen(false);
          const fn = pendingAction;
          setPendingAction(null);
          fn?.();
        }}
      />

      {/* Clean Bottom Floating Glass Dock */}
      <nav className="surface-glass fixed inset-x-3 bottom-3 z-30 mx-auto max-w-[456px] rounded-[22px] border px-2 py-1.5 shadow-[var(--shadow-float)]">
        <div className="grid grid-cols-4 gap-1">
          {[
            { id: "home" as const, icon: Home, label: t("nav.home") },
            {
              id: "dining" as const,
              icon: UtensilsCrossed,
              label: isAr ? "المطعم" : "Dining",
            },
            {
              id: "services" as const,
              icon: ConciergeBell,
              label: isAr ? "الخدمات" : "Services",
            },
            {
              id: "orders" as const,
              icon: Bell,
              label: t("guest.myOrders"),
              badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <motion.button
                key={tab.id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  if (tab.id === "dining") setDiningInitialCategory("all");
                  goSection(tab.id);
                }}
                className={`relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-[16px] px-2 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "btn-primary shadow-xs"
                    : "text-[var(--text-secondary)] hover:bg-[var(--accent-soft)]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`absolute end-3 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold ${
                      active
                        ? "bg-[var(--accent-primary-ink)] text-[var(--accent-primary)]"
                        : "bg-red-500 text-white"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
