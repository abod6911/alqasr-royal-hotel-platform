import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  ConciergeBell,
  Home,
  Lock,
  UtensilsCrossed,
  Wrench,
} from "lucide-react";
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

type GuestTab = "home" | "dining" | "requests" | "concierge";

function resolveUpsellDepartment(offer: UpsellOffer): RequestDepartment {
  if (offer.id === "up-laundry" || offer.id === "up-occasion-decor") {
    return "housekeeping";
  }
  return "reception";
}

export function GuestPortalPage() {
  const { roomNumber = "204" } = useParams();
  const { state, submitRequest } = useHotelStore();
  const { isEnabled } = useFeatureFlags();
  const { lang, setLang, t, loc } = useLanguage();

  const [activeTab, setActiveTab] = useState<GuestTab>("home");
  const [diningInitialCategory, setDiningInitialCategory] = useState<
    MenuCategoryKey | "buffet" | "all" | undefined
  >(undefined);
  const [toast, setToast] = useState<{ msg: string; kind: "success" | "error" } | null>(
    null
  );
  const [pinVerified, setPinVerified] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const room = useMemo(() => {
    return state.rooms.find((r) => r.roomNumber === roomNumber) ?? state.rooms[0];
  }, [state.rooms, roomNumber]);

  const roomRequests = useMemo(() => {
    return state.requests.filter((req) => req.roomNumber === room.roomNumber);
  }, [state.requests, room.roomNumber]);

  const requirePinCheck =
    (isEnabled("enableRoomPinSecurity") || state.settings.requirePinForPaidOrders) &&
    !pinVerified;

  const showToast = (msg: string, kind: "success" | "error" = "success") => {
    setToast({ msg, kind });
    window.setTimeout(() => setToast(null), 3400);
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
      setActiveTab("home");
      showToast(t("dining.orderSent"), "success");
    }
    return allOk;
  };

  const handleRequestUpsell = (offer: UpsellOffer) => {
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
      setActiveTab("home");
      showToast(`${t("requests.sentTo")} ${t(`dept.${department}`)}`, "success");
    });
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] pb-32">
      {/* Mobile-First Sticky Glass Header */}
      <header className="surface-glass sticky top-0 z-30 border-b">
        <div className="mx-auto flex max-w-[480px] items-center justify-between gap-2 px-4 py-3">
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
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-primary)]">
                  <Lock className="h-3 w-3 text-emerald-500" />
                  <span>#{room.roomNumber}</span>
                </span>
              </div>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {loc(state.settings.hotelName)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-full bg-[var(--bg-muted)] p-0.5">
            {SUPPORTED_LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`btn-tactile rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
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
      </header>

      <main className="mx-auto max-w-[480px] space-y-4 px-4 pt-4">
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
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="space-y-4"
          >
            {activeTab === "home" && (
              <>
                <TimeAwareHero
                  settings={state.settings}
                  roomNumber={room.roomNumber}
                  onGoDining={(cat) => {
                    setDiningInitialCategory(cat);
                    setActiveTab("dining");
                  }}
                  onGoUpsells={() => {
                    const el = document.getElementById("guest-upsells-section");
                    el?.scrollIntoView({ behavior: "smooth" });
                  }}
                />

                <WifiQuickCard
                  ssid={state.settings.wifiSsid}
                  password={state.settings.wifiPassword}
                  hotelName={loc(state.settings.hotelName)}
                />

                <LiveRequestTracker requests={roomRequests} />

                <div className="grid grid-cols-2 gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      setDiningInitialCategory("all");
                      setActiveTab("dining");
                    }}
                    className="surface-card squircle-card flex items-center gap-3 p-3.5 text-start transition hover:bg-[var(--accent-soft)]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <UtensilsCrossed className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-xs font-bold text-[var(--text-primary)]">
                        {t("nav.dining")}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">24/7</span>
                    </div>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setActiveTab("requests")}
                    className="surface-card squircle-card flex items-center gap-3 p-3.5 text-start transition hover:bg-[var(--accent-soft)]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-sky-500/15 text-sky-600 dark:text-sky-400">
                      <ConciergeBell className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block text-xs font-bold text-[var(--text-primary)]">
                        {t("nav.requests")}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        DND • {t("common.care")}
                      </span>
                    </div>
                  </motion.button>
                </div>

                {isEnabled("enableUpsellsModule") && (
                  <div id="guest-upsells-section">
                    <UpsellsHub
                      upsells={state.upsells}
                      currency={state.settings.currency}
                      onRequestUpsell={handleRequestUpsell}
                    />
                  </div>
                )}
              </>
            )}

            {activeTab === "dining" && (
              <RoomServiceMenu
                menu={state.menu}
                settings={state.settings}
                initialCategory={diningInitialCategory}
                onPlaceOrder={handlePlaceOrder}
              />
            )}

            {activeTab === "requests" && (
              <QuickRequestsAndMaintenance
                room={room}
                onFeedback={(msg, kind) => showToast(msg, kind)}
              />
            )}

            {activeTab === "concierge" && (
              <ConciergeInfoTab
                roomNumber={room.roomNumber}
                settings={state.settings}
                events={state.events}
                faqs={state.faqs}
                cityGuide={state.cityGuide}
                onFeedback={(msg, kind) => showToast(msg, kind)}
                onOpenBuffet={() => {
                  setDiningInitialCategory("buffet");
                  setActiveTab("dining");
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <HybridSupportSheet
        roomNumber={room.roomNumber}
        settings={state.settings}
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

      {/* Spring-feel Bottom Tab Bar */}
      <nav className="surface-glass fixed inset-x-0 bottom-14 z-30 mx-auto max-w-[460px] rounded-[22px] border px-2 py-1.5 shadow-[var(--shadow-float)]">
        <div className="grid grid-cols-4 gap-1">
          {[
            { id: "home" as const, icon: Home, label: t("nav.home") },
            { id: "dining" as const, icon: UtensilsCrossed, label: t("nav.dining") },
            { id: "requests" as const, icon: Wrench, label: t("nav.requests") },
            { id: "concierge" as const, icon: Compass, label: t("nav.concierge") },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-[16px] px-2 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "btn-primary shadow-xs"
                    : "text-[var(--text-secondary)] hover:bg-[var(--accent-soft)]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{tab.label}</span>
              </motion.button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
