import React, { useState } from "react";
import { motion } from "framer-motion";
import { Award, Check, Copy, ExternalLink, KeyRound, Lock, Palette, Plus, RotateCcw, Trash2 } from "lucide-react";
import { STAFF_ROLE_CONFIG, STAFF_ROLE_ORDER } from "../../config/staffRoles";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { useTheme } from "../../contexts/ThemeContext";
import { sha256Hex } from "../../services/securityService";
import type {
  BreakfastMode,
  CardRadiusStyle,
  CityPlaceCategory,
  FontStylePreset,
  StaffRole,
  ThemePreset,
} from "../../types/hotel";

type CmsSubTab = "design" | "brand" | "wifi_breakfast" | "menu_upsells" | "rooms_events" | "guide_faq";

const ACCENT_SWATCHES = ["#141416", "#0F4C81", "#065F46", "#7C2D12", "#6D28D9", "#B45309"];
const GOLD_SWATCHES = ["#A67C2E", "#D4AF37", "#0EA5E9", "#10B981", "#E11D48", "#8B5CF6"];

export function CmsManager() {
  const {
    state,
    dataMode,
    updateSettings,
    upsertMenuItem,
    deleteMenuItem,
    upsertUpsell,
    upsertCityPlace,
    deleteCityPlace,
    upsertFaq,
    deleteFaq,
    upsertEvent,
    deleteEvent,
    upsertRoomCategory,
  } = useHotelStore();
  const isSupabaseMode = dataMode === "supabase";
  const { lang, loc } = useLanguage();
  const { setMode } = useTheme();
  const isAr = lang === "ar";

  const [subTab, setSubTab] = useState<CmsSubTab>("design");
  const [savedNotice, setSavedNotice] = useState(false);

  // Quick Add Forms
  const [newMenuAr, setNewMenuAr] = useState("");
  const [newMenuEn, setNewMenuEn] = useState("");
  const [newMenuPrice, setNewMenuPrice] = useState("65");

  const [newEvAr, setNewEvAr] = useState("");
  const [newEvEn, setNewEvEn] = useState("");
  const [newEvTime, setNewEvTime] = useState("20:00 – 22:00");

  const [newPlaceAr, setNewPlaceAr] = useState("");
  const [newPlaceEn, setNewPlaceEn] = useState("");
  const [newPlaceCat, setNewPlaceCat] = useState<CityPlaceCategory>("cafe");
  const [newPlaceFeatured, setNewPlaceFeatured] = useState(false);

  const [newFaqArQ, setNewFaqArQ] = useState("");
  const [newFaqEnQ, setNewFaqEnQ] = useState("");
  const [newFaqArA, setNewFaqArA] = useState("");
  const [newFaqEnA, setNewFaqEnA] = useState("");

  // Isolated Department Portals & Passcode state
  const [rolePinDrafts, setRolePinDrafts] = useState<Partial<Record<StaffRole, string>>>({});
  const [savedRolePin, setSavedRolePin] = useState<StaffRole | null>(null);
  const [copiedRoleRoute, setCopiedRoleRoute] = useState<StaffRole | null>(null);

  const handleSaveRolePin = async (roleKey: StaffRole) => {
    const cleanPin = (rolePinDrafts[roleKey] ?? "").replace(/\D/g, "").slice(0, 8);
    if (cleanPin.length < 4) return;
    const hash = await sha256Hex(cleanPin);
    updateSettings({
      rolePasscodeHashes: {
        ...state.settings.rolePasscodeHashes,
        [roleKey]: hash,
      },
      ...(roleKey === "manager" ? { staffPasscodeHash: hash } : {}),
    });
    setRolePinDrafts((prev) => ({ ...prev, [roleKey]: "" }));
    setSavedRolePin(roleKey);
    flashSaved();
    window.setTimeout(() => {
      setSavedRolePin((curr) => (curr === roleKey ? null : curr));
    }, 2000);
  };

  const handleCopyPortalUrl = async (roleKey: StaffRole) => {
    const route = STAFF_ROLE_CONFIG[roleKey].route;
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${route}` : route;
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      // Ignore clipboard fallback
    }
    setCopiedRoleRoute(roleKey);
    window.setTimeout(() => {
      setCopiedRoleRoute((curr) => (curr === roleKey ? null : curr));
    }, 1800);
  };

  const flashSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleAddMenu = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMenuAr.trim() && !newMenuEn.trim()) return;
    upsertMenuItem({
      id: `menu-${Date.now()}`,
      category: "mains",
      name: {
        ar: newMenuAr.trim() || newMenuEn.trim(),
        en: newMenuEn.trim() || newMenuAr.trim(),
      },
      description: {
        ar: "يُحضّر طازجاً حسب الطلب.",
        en: "Prepared fresh to order.",
      },
      price: Number(newMenuPrice) || 65,
      prepMinutes: 18,
      dietaryTags: ["Chef Special"],
      imageUrl:
        "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80",
      available: true,
    });
    setNewMenuAr("");
    setNewMenuEn("");
    flashSaved();
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvAr.trim() && !newEvEn.trim()) return;
    upsertEvent({
      id: `ev-${Date.now()}`,
      title: {
        ar: newEvAr.trim() || newEvEn.trim(),
        en: newEvEn.trim() || newEvAr.trim(),
      },
      timeLabel: newEvTime.trim() || "20:00 – 22:00",
      location: { ar: "البهو الرئيسي", en: "Grand Lobby" },
      description: { ar: "فعالية خاصة لنزلاء الفندق.", en: "Exclusive guest event." },
      dayTag: { ar: "اليوم", en: "Tonight" },
    });
    setNewEvAr("");
    setNewEvEn("");
    flashSaved();
  };

  const handleAddPlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaceAr.trim() && !newPlaceEn.trim()) return;
    upsertCityPlace({
      id: `cg-${Date.now()}`,
      category: newPlaceCat,
      name: {
        ar: newPlaceAr.trim() || newPlaceEn.trim(),
        en: newPlaceEn.trim() || newPlaceAr.trim(),
      },
      description: { ar: "موقع موصى به.", en: "Curated spot." },
      distanceLabel: "600m",
      rating: 4.8,
      mapQuery: newPlaceEn.trim() || newPlaceAr.trim(),
      isFeaturedPartner: newPlaceFeatured,
    });
    setNewPlaceAr("");
    setNewPlaceEn("");
    setNewPlaceFeatured(false);
    flashSaved();
  };

  const handleAddFaq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFaqArQ.trim() && !newFaqEnQ.trim()) return;
    upsertFaq({
      id: `faq-${Date.now()}`,
      question: {
        ar: newFaqArQ.trim() || newFaqEnQ.trim(),
        en: newFaqEnQ.trim() || newFaqArQ.trim(),
      },
      answer: {
        ar: newFaqArA.trim() || newFaqEnA.trim() || "تواصل مع الاستقبال.",
        en: newFaqEnA.trim() || newFaqArA.trim() || "Contact reception.",
      },
    });
    setNewFaqArQ("");
    setNewFaqEnQ("");
    setNewFaqArA("");
    setNewFaqEnA("");
    flashSaved();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "design" as const, ar: "استوديو التصميم", en: "Design Studio" },
            { id: "brand" as const, ar: "الهوية والأمان", en: "Identity & Security" },
            { id: "wifi_breakfast" as const, ar: "Wi-Fi والبوفيه", en: "Wi-Fi & Buffet" },
            { id: "menu_upsells" as const, ar: "القائمة والترقيات", en: "Menu & Upsells" },
            { id: "rooms_events" as const, ar: "الفئات والفعاليات", en: "Suites & Events" },
            { id: "guide_faq" as const, ar: "الدليل والأسئلة", en: "Guide & FAQ" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`btn-tactile rounded-full px-3.5 py-2 text-xs font-semibold ${
                subTab === tab.id
                  ? "btn-primary"
                  : "surface-card text-[var(--text-secondary)]"
              }`}
            >
              {isAr ? tab.ar : tab.en}
            </button>
          ))}
        </div>

        {savedNotice && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <Check className="h-3.5 w-3.5" />
            <span>{isAr ? "تم التحديث فوراً" : "Live updated"}</span>
          </span>
        )}
      </div>

      {/* FULL OWNER DESIGN STUDIO */}
      {subTab === "design" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="surface-card squircle-card space-y-5 p-5 lg:col-span-2">
            {/* Theme Preset */}
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                <Palette className="h-4 w-4 text-[var(--accent-gold)]" />
                <span>{isAr ? "النمط الأساسي للموقع" : "Base Luxury Theme"}</span>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      id: "clean-white-charcoal" as ThemePreset,
                      ar: "الأبيض النقي والفحمي",
                      en: "Clean White & Charcoal",
                      preview: "bg-[#F7F7F5] text-[#141416] border-black/15",
                    },
                    {
                      id: "royal-black-gold" as ThemePreset,
                      ar: "الأسود الملكي والذهبي",
                      en: "Royal Black & Gold",
                      preview: "bg-[#0A0A0C] text-[#D4AF37] border-[#D4AF37]/40",
                    },
                  ] as const
                ).map((preset) => {
                  const active = state.settings.themePreset === preset.id;
                  return (
                    <motion.button
                      key={preset.id}
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        updateSettings({
                          themePreset: preset.id,
                          accentColor: "",
                          highlightColor: "",
                        });
                        setMode(preset.id === "royal-black-gold" ? "dark" : "light");
                        flashSaved();
                      }}
                      className={`flex items-center justify-between rounded-[16px] border-2 p-4 text-start transition ${preset.preview} ${
                        active ? "ring-2 ring-[var(--accent-gold)]" : "opacity-80"
                      }`}
                    >
                      <span className="text-sm font-bold">
                        {isAr ? preset.ar : preset.en}
                      </span>
                      {active && <Check className="h-4 w-4 shrink-0" />}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Custom Accent & Highlight Colors */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[var(--text-secondary)]">
                  {isAr ? "لون الأزرار الأساسي" : "Primary Button Color"}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        updateSettings({ accentColor: hex });
                        flashSaved();
                      }}
                      className={`h-8 w-8 rounded-full border-2 transition ${
                        state.settings.accentColor === hex
                          ? "scale-110 border-[var(--text-primary)]"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                    />
                  ))}
                  <input
                    type="color"
                    value={state.settings.accentColor || "#141416"}
                    onChange={(e) => {
                      updateSettings({ accentColor: e.target.value });
                      flashSaved();
                    }}
                    className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[var(--text-secondary)]">
                  {isAr ? "اللون المميز / الذهبي" : "Highlight / Gold Accent"}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {GOLD_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        updateSettings({ highlightColor: hex });
                        flashSaved();
                      }}
                      className={`h-8 w-8 rounded-full border-2 transition ${
                        state.settings.highlightColor === hex
                          ? "scale-110 border-[var(--text-primary)]"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                    />
                  ))}
                  <input
                    type="color"
                    value={state.settings.highlightColor || "#A67C2E"}
                    onChange={(e) => {
                      updateSettings({ highlightColor: e.target.value });
                      flashSaved();
                    }}
                    className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </div>
              </div>
            </div>

            {/* Corner Radius & Typography */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[var(--text-secondary)]">
                  {isAr ? "استدارة البطاقات" : "Card Corner Style"}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "sharp" as CardRadiusStyle, ar: "حاد", en: "Crisp" },
                      { id: "squircle" as CardRadiusStyle, ar: "آبل", en: "Apple" },
                      { id: "pill" as CardRadiusStyle, ar: "ناعم", en: "Soft" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        updateSettings({ cardRadiusStyle: opt.id });
                        flashSaved();
                      }}
                      className={`btn-tactile rounded-[10px] py-2 text-xs font-semibold ${
                        state.settings.cardRadiusStyle === opt.id
                          ? "btn-primary"
                          : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {isAr ? opt.ar : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[var(--text-secondary)]">
                  {isAr ? "نمط الخط للشعار" : "Brand Typography"}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: "editorial" as FontStylePreset, ar: "فندقي فاخر", en: "Editorial" },
                      { id: "modern" as FontStylePreset, ar: "عصري نظيف", en: "Modern" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        updateSettings({ fontStyle: opt.id });
                        flashSaved();
                      }}
                      className={`btn-tactile rounded-[10px] py-2 text-xs font-semibold ${
                        state.settings.fontStyle === opt.id
                          ? "btn-primary"
                          : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {isAr ? opt.ar : opt.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Hero & Logo Images */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
                  {isAr ? "رابط صورة الواجهة (Hero URL)" : "Hero Cover Image URL"}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={state.settings.heroImageUrl}
                  onChange={(e) => {
                    updateSettings({ heroImageUrl: e.target.value });
                    flashSaved();
                  }}
                  placeholder="https://..."
                  className="w-full rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
                  {isAr ? "رابط صورة الشعار (اختياري)" : "Logo Image URL (optional)"}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={state.settings.logoImageUrl}
                  onChange={(e) => {
                    updateSettings({ logoImageUrl: e.target.value });
                    flashSaved();
                  }}
                  placeholder="https://..."
                  className="w-full rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                updateSettings({
                  accentColor: "",
                  highlightColor: "",
                  cardRadiusStyle: "squircle",
                  fontStyle: "editorial",
                });
                flashSaved();
              }}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isAr ? "إعادة ضبط الألوان" : "Reset Custom Colors"}</span>
            </button>
          </div>

          {/* Live Design Preview Card */}
          <div className="surface-card squircle-card space-y-3 p-4">
            <p className="text-xs font-bold text-[var(--text-muted)]">
              {isAr ? "معاينة فورية للتصميم" : "Live Brand Preview"}
            </p>
            <div className="surface-elevated squircle-card overflow-hidden">
              <div className="relative h-28">
                <img
                  src={state.settings.heroImageUrl}
                  alt="Preview"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
                <div className="absolute bottom-2.5 inset-x-3 text-white">
                  <span className="font-editorial text-sm font-bold text-[var(--accent-gold)]">
                    {state.settings.logoText}
                  </span>
                  <p className="truncate text-xs font-bold">
                    {loc(state.settings.hotelName)}
                  </p>
                </div>
              </div>
              <div className="space-y-2.5 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">
                    {isAr ? "جناح ملكي" : "Royal Suite"}
                  </span>
                  <span className="font-bold text-[var(--accent-gold)]">
                    1,450 {state.settings.currency}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-primary w-full rounded-[12px] py-2 text-xs font-bold"
                >
                  {isAr ? "زر المعاينة الرئيسي" : "Primary Button"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BRAND & SECURITY & LOCATION */}
      {subTab === "brand" && (
        <div className="surface-card squircle-card grid gap-4 p-5 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "اسم الفندق (عربي)" : "Hotel Name (AR)"}
            </label>
            <input
              type="text"
              value={state.settings.hotelName.ar}
              onChange={(e) => {
                updateSettings({
                  hotelName: { ...state.settings.hotelName, ar: e.target.value },
                });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "اسم الفندق (إنجليزي)" : "Hotel Name (EN)"}
            </label>
            <input
              type="text"
              value={state.settings.hotelName.en}
              onChange={(e) => {
                updateSettings({
                  hotelName: { ...state.settings.hotelName, en: e.target.value },
                });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "رمز الشعار" : "Brand Monogram"}
            </label>
            <input
              type="text"
              value={state.settings.logoText}
              onChange={(e) => {
                updateSettings({ logoText: e.target.value });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm font-bold outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "عتبة SLA (دقائق)" : "SLA Threshold (min)"}
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={state.settings.slaMinutesThreshold}
              onChange={(e) => {
                updateSettings({ slaMinutesThreshold: Number(e.target.value) || 10 });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "خط العرض (Latitude لمواقيت الصلاة والقبلة)" : "Hotel Latitude (Prayer/Qibla)"}
            </label>
            <input
              type="number"
              step="0.0001"
              dir="ltr"
              value={state.settings.latitude}
              onChange={(e) => {
                updateSettings({ latitude: Number(e.target.value) || 24.6776 });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "خط الطول (Longitude لمواقيت الصلاة والقبلة)" : "Hotel Longitude (Prayer/Qibla)"}
            </label>
            <input
              type="number"
              step="0.0001"
              dir="ltr"
              value={state.settings.longitude}
              onChange={(e) => {
                updateSettings({ longitude: Number(e.target.value) || 46.6253 });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "هاتف الاستقبال" : "Reception Phone"}
            </label>
            <input
              type="text"
              dir="ltr"
              value={state.settings.phone}
              onChange={(e) => {
                updateSettings({ phone: e.target.value });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "رقم واتساب" : "WhatsApp Number"}
            </label>
            <input
              type="text"
              dir="ltr"
              value={state.settings.whatsapp}
              onChange={(e) => {
                updateSettings({ whatsapp: e.target.value });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-sm outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "رابط خارجي اختياري (externalReviewLink)" : "Optional External Link (externalReviewLink)"}
            </label>
            <input
              type="url"
              dir="ltr"
              value={state.settings.externalReviewLink}
              onChange={(e) => {
                updateSettings({ externalReviewLink: e.target.value });
                flashSaved();
              }}
              placeholder="https://maps.google.com/..."
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-xs outline-none"
            />
          </div>

          <div className="md:col-span-2 flex items-center justify-between rounded-[14px] bg-[var(--bg-muted)] p-3.5">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {isAr ? "طلب رمز PIN للغرفة قبل الطلبات المدفوعة" : "Require Room PIN before Paid Orders"}
            </span>
            <input
              type="checkbox"
              checked={state.settings.requirePinForPaidOrders}
              onChange={(e) => {
                updateSettings({ requirePinForPaidOrders: e.target.checked });
                flashSaved();
              }}
              className="h-5 w-5 accent-[var(--accent-primary)]"
            />
          </div>

          {/* Isolated Department Portals & Passcodes Manager */}
          <div className="md:col-span-2 mt-2 space-y-3 border-t border-[var(--border-hairline)] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {isSupabaseMode
                      ? isAr
                        ? "بوابات الأقسام المستقلة (Supabase Auth)"
                        : "Isolated Department Portals (Supabase Auth)"
                      : isAr
                      ? "بوابات الأقسام المستقلة ورموز الدخول"
                      : "Isolated Department Portals & Passcodes"}
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {isSupabaseMode
                      ? isAr
                        ? "في وضع Supabase، تتم إدارة حسابات وصلاحيات الموظفين عبر Supabase Auth وجدول staff_memberships."
                        : "In Supabase mode, staff credentials and roles are managed via Supabase Auth and public.staff_memberships."
                      : isAr
                      ? "أرسل لكل قسم رابطه الخاص ورمزه السري فقط — لا يمكن لأي موظف التبديل إلى المدير أو رؤية أقسام أخرى."
                      : "Share each department its own isolated URL & PIN — staff cannot switch to Manager or see other departments."}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-2.5 md:grid-cols-2">
              {STAFF_ROLE_ORDER.map((roleKey) => {
                const cfg = STAFF_ROLE_CONFIG[roleKey];
                const draft = rolePinDrafts[roleKey] ?? "";
                const canSave = draft.replace(/\D/g, "").length >= 4;
                const justSaved = savedRolePin === roleKey;
                const justCopied = copiedRoleRoute === roleKey;
                return (
                  <div
                    key={roleKey}
                    className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cfg.badgeBgClass} ${cfg.accentTextClass}`}
                        >
                          {isAr ? cfg.ar : cfg.en}
                        </span>
                        <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]" dir="ltr">
                          {cfg.route}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyPortalUrl(roleKey)}
                          className="inline-flex items-center gap-1 rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold"
                        >
                          {justCopied ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{justCopied ? (isAr ? "نُسخ" : "Copied") : isAr ? "نسخ" : "Copy"}</span>
                        </button>
                        <a
                          href={cfg.route}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          title={isAr ? "فتح البوابة" : "Open portal"}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>

                    {!isSupabaseMode && (
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <KeyRound className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                          <input
                            type="password"
                            inputMode="numeric"
                            dir="ltr"
                            maxLength={8}
                            value={draft}
                            onChange={(e) =>
                              setRolePinDrafts((prev) => ({
                                ...prev,
                                [roleKey]: e.target.value.replace(/\D/g, "").slice(0, 8),
                              }))
                            }
                            placeholder={
                              isAr ? "رمز جديد (4-8 أرقام)" : "New PIN (4-8 digits)"
                            }
                            className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1.5 ps-8 pe-2.5 font-mono text-xs outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={!canSave}
                          onClick={() => handleSaveRolePin(roleKey)}
                          className="btn-primary shrink-0 rounded-[10px] px-3 py-1.5 text-xs font-bold disabled:opacity-40"
                        >
                          {justSaved ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="h-3.5 w-3.5" />
                              <span>{isAr ? "تم" : "Saved"}</span>
                            </span>
                          ) : isAr ? (
                            "تحديث الرمز"
                          ) : (
                            "Update PIN"
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* WIFI & BREAKFAST */}
      {subTab === "wifi_breakfast" && (
        <div className="surface-card squircle-card grid gap-4 p-5 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              Wi-Fi SSID
            </label>
            <input
              type="text"
              dir="ltr"
              value={state.settings.wifiSsid}
              onChange={(e) => {
                updateSettings({ wifiSsid: e.target.value });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              Wi-Fi Password
            </label>
            <input
              type="text"
              dir="ltr"
              value={state.settings.wifiPassword}
              onChange={(e) => {
                updateSettings({ wifiPassword: e.target.value });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-sm outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "نمط الإفطار والبوفيه" : "Breakfast Mode"}
            </label>
            <select
              value={state.settings.breakfastMode}
              onChange={(e) => {
                updateSettings({ breakfastMode: e.target.value as BreakfastMode });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm outline-none"
            >
              <option value="free_buffet">{isAr ? "بوفيه مجاني" : "Free Open Buffet"}</option>
              <option value="paid_buffet">{isAr ? "بوفيه مدفوع" : "Paid Buffet"}</option>
              <option value="none">{isAr ? "مخفي" : "None (Hidden)"}</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "ساعات الإفطار" : "Breakfast Hours"}
            </label>
            <input
              type="text"
              dir="ltr"
              value={state.settings.breakfastHours}
              onChange={(e) => {
                updateSettings({ breakfastHours: e.target.value });
                flashSaved();
              }}
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-sm outline-none"
            />
          </div>

          {state.settings.breakfastMode === "paid_buffet" && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
                {isAr ? "سعر البوفيه للفرد" : "Buffet Price Per Guest"}
              </label>
              <input
                type="number"
                value={state.settings.breakfastPrice}
                onChange={(e) => {
                  updateSettings({ breakfastPrice: Number(e.target.value) || 0 });
                  flashSaved();
                }}
                className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm outline-none"
              />
            </div>
          )}
        </div>
      )}

      {/* MENU & UPSELLS */}
      {subTab === "menu_upsells" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddMenu}
            className="surface-card squircle-card grid gap-2.5 p-4 sm:grid-cols-4"
          >
            <input
              type="text"
              value={newMenuAr}
              onChange={(e) => setNewMenuAr(e.target.value)}
              placeholder={isAr ? "اسم الصنف (عربي)" : "Item Name (AR)"}
              className="rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
            />
            <input
              type="text"
              value={newMenuEn}
              onChange={(e) => setNewMenuEn(e.target.value)}
              placeholder={isAr ? "اسم الصنف (إنجليزي)" : "Item Name (EN)"}
              className="rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
            />
            <input
              type="number"
              value={newMenuPrice}
              onChange={(e) => setNewMenuPrice(e.target.value)}
              placeholder="Price"
              className="rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
            />
            <button
              type="submit"
              className="btn-primary inline-flex items-center justify-center gap-1 rounded-[11px] px-3 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? "إضافة صنف" : "Add Item"}</span>
            </button>
          </form>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="surface-card squircle-card p-4">
              <h4 className="mb-3 text-xs font-bold text-[var(--text-secondary)]">
                {isAr ? "قائمة الطعام" : "Menu"} ({state.menu.length})
              </h4>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {state.menu.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-muted)] px-3 py-2"
                  >
                    <p className="min-w-0 flex-1 truncate text-xs font-bold">{loc(item.name)}</p>
                    <input
                      type="number"
                      value={item.price}
                      onChange={(e) =>
                        upsertMenuItem({ ...item, price: Number(e.target.value) || 0 })
                      }
                      className="w-16 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-1 text-center text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        upsertMenuItem({ ...item, available: !item.available })
                      }
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        item.available
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-red-500/15 text-red-600 dark:text-red-400"
                      }`}
                    >
                      {item.available ? (isAr ? "متوفر" : "IN") : isAr ? "نفذ" : "OUT"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMenuItem(item.id)}
                      className="p-1 text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-card squircle-card p-4">
              <h4 className="mb-3 text-xs font-bold text-[var(--text-secondary)]">
                {isAr ? "الترقيات والباقات" : "Upsells"}
              </h4>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {state.upsells.map((offer) => (
                  <div
                    key={offer.id}
                    className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-muted)] px-3 py-2"
                  >
                    <p className="min-w-0 flex-1 truncate text-xs font-bold">
                      {loc(offer.title)}
                    </p>
                    <input
                      type="number"
                      value={offer.price}
                      onChange={(e) =>
                        upsertUpsell({ ...offer, price: Number(e.target.value) || 0 })
                      }
                      className="w-20 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-center text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        upsertUpsell({ ...offer, available: !offer.available })
                      }
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        offer.available
                          ? "bg-emerald-500/15 text-emerald-600"
                          : "bg-zinc-500/20 text-zinc-500"
                      }`}
                    >
                      {offer.available ? "ON" : "OFF"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROOM CATEGORIES & EVENTS */}
      {subTab === "rooms_events" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="surface-card squircle-card space-y-3 p-4">
            <h4 className="text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "فئات الغرف والأسعار" : "Room Categories & Rates"}
            </h4>
            <div className="space-y-2.5">
              {state.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="space-y-2 rounded-[14px] bg-[var(--bg-muted)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{loc(cat.name)}</span>
                    <input
                      type="number"
                      value={cat.nightlyRate}
                      onChange={(e) => {
                        upsertRoomCategory({
                          ...cat,
                          nightlyRate: Number(e.target.value) || 0,
                        });
                        flashSaved();
                      }}
                      className="w-24 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-center text-xs font-bold"
                    />
                  </div>
                  <input
                    type="url"
                    dir="ltr"
                    value={cat.imageUrl}
                    onChange={(e) => {
                      upsertRoomCategory({ ...cat, imageUrl: e.target.value });
                      flashSaved();
                    }}
                    className="w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[10px] outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="surface-card squircle-card space-y-3 p-4">
            <h4 className="text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "فعاليات الفندق" : "Hotel Events"}
            </h4>
            <form onSubmit={handleAddEvent} className="grid gap-2">
              <input
                type="text"
                value={newEvAr}
                onChange={(e) => setNewEvAr(e.target.value)}
                placeholder={isAr ? "اسم الفعالية (عربي)" : "Event Name (AR)"}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              />
              <input
                type="text"
                value={newEvEn}
                onChange={(e) => setNewEvEn(e.target.value)}
                placeholder={isAr ? "اسم الفعالية (إنجليزي)" : "Event Name (EN)"}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              />
              <input
                type="text"
                dir="ltr"
                value={newEvTime}
                onChange={(e) => setNewEvTime(e.target.value)}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs outline-none"
              />
              <button
                type="submit"
                className="btn-primary rounded-[10px] py-2 text-xs font-semibold"
              >
                {isAr ? "إضافة فعالية" : "Add Event"}
              </button>
            </form>
            <div className="space-y-2">
              {state.events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-muted)] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{loc(ev.title)}</p>
                    <p className="font-mono text-[10px] text-[var(--text-muted)]">
                      {ev.timeLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteEvent(ev.id)}
                    className="p-1 text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CITY GUIDE & FAQ */}
      {subTab === "guide_faq" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="surface-card squircle-card space-y-3 p-4">
            <h4 className="text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "دليل المدينة والشركاء" : "City Guide"}
            </h4>
            <form onSubmit={handleAddPlace} className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={newPlaceAr}
                onChange={(e) => setNewPlaceAr(e.target.value)}
                placeholder={isAr ? "الاسم (عربي)" : "Name (AR)"}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              />
              <input
                type="text"
                value={newPlaceEn}
                onChange={(e) => setNewPlaceEn(e.target.value)}
                placeholder={isAr ? "الاسم (إنجليزي)" : "Name (EN)"}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              />
              <select
                value={newPlaceCat}
                onChange={(e) => setNewPlaceCat(e.target.value as CityPlaceCategory)}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              >
                <option value="cafe">Cafe</option>
                <option value="restaurant">Restaurant</option>
                <option value="pharmacy">Pharmacy</option>
                <option value="landmark">Landmark</option>
              </select>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={newPlaceFeatured}
                  onChange={(e) => setNewPlaceFeatured(e.target.checked)}
                />
                <span>{isAr ? "شريك مميز" : "Partner"}</span>
              </label>
              <button
                type="submit"
                className="btn-primary sm:col-span-2 rounded-[10px] py-2 text-xs font-semibold"
              >
                {isAr ? "إضافة" : "Add Place"}
              </button>
            </form>

            <div className="space-y-2">
              {state.cityGuide.map((place) => (
                <div
                  key={place.id}
                  className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-muted)] px-3 py-2"
                >
                  <p className="min-w-0 flex-1 truncate text-xs font-bold">
                    {loc(place.name)}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      upsertCityPlace({
                        ...place,
                        isFeaturedPartner: !place.isFeaturedPartner,
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      place.isFeaturedPartner
                        ? "bg-amber-500/20 text-amber-600"
                        : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                    }`}
                  >
                    <Award className="h-2.5 w-2.5" />
                    <span>Partner</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCityPlace(place.id)}
                    className="p-1 text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-card squircle-card space-y-3 p-4">
            <h4 className="text-xs font-bold text-[var(--text-secondary)]">
              {isAr ? "الأسئلة الشائعة" : "FAQs"}
            </h4>
            <form onSubmit={handleAddFaq} className="grid gap-2">
              <input
                type="text"
                value={newFaqArQ}
                onChange={(e) => setNewFaqArQ(e.target.value)}
                placeholder={isAr ? "السؤال (عربي)" : "Question (AR)"}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              />
              <input
                type="text"
                value={newFaqEnQ}
                onChange={(e) => setNewFaqEnQ(e.target.value)}
                placeholder={isAr ? "السؤال (إنجليزي)" : "Question (EN)"}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              />
              <input
                type="text"
                value={newFaqArA}
                onChange={(e) => setNewFaqArA(e.target.value)}
                placeholder={isAr ? "الإجابة (عربي)" : "Answer (AR)"}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              />
              <input
                type="text"
                value={newFaqEnA}
                onChange={(e) => setNewFaqEnA(e.target.value)}
                placeholder={isAr ? "الإجابة (إنجليزي)" : "Answer (EN)"}
                className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              />
              <button
                type="submit"
                className="btn-primary rounded-[10px] py-2 text-xs font-semibold"
              >
                {isAr ? "إضافة سؤال" : "Add FAQ"}
              </button>
            </form>

            <div className="space-y-2">
              {state.faqs.map((faq) => (
                <div
                  key={faq.id}
                  className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-muted)] px-3 py-2"
                >
                  <p className="min-w-0 flex-1 truncate text-xs font-semibold">
                    {loc(faq.question)}
                  </p>
                  <button
                    type="button"
                    onClick={() => deleteFaq(faq.id)}
                    className="p-1 text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
