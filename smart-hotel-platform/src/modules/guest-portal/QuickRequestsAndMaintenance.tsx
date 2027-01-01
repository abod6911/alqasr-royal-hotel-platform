import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bed,
  BedDouble,
  BellOff,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ConciergeBell,
  Droplets,
  Flame,
  Lightbulb,
  Loader2,
  Minus,
  MoonStar,
  Plus,
  Shirt,
  Snowflake,
  Tv,
  Utensils,
  Wind,
  Wrench,
  X,
} from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { MAX_MAINTENANCE_PHOTO_BYTES } from "../../services/supabaseGuestService";
import type { LocalizedText, RequestDepartment, Room } from "../../types/hotel";
import {
  DELIVERY_PREFERENCE_LABELS,
  QUICK_AMENITY_DEFINITIONS,
  adjustAmenityQuantity,
  buildDepartmentServicePayloads,
  toggleAmenitySelection,
  type DeliveryPreferenceKey,
} from "./serviceRequestBatch";

export interface AsyncGuestRequestPayload {
  kind: "quick_request" | "maintenance";
  department: RequestDepartment;
  title: LocalizedText;
  originalText: string;
  maintenanceCategory?: "ac" | "lighting" | "plumbing" | "tv_wifi" | "other";
  photoPath?: string;
}

interface QuickRequestsAndMaintenanceProps {
  room: Room;
  mode?: "all" | "services" | "maintenance";
  onFeedback: (msg: string, kind?: "success" | "error", showTrackCta?: boolean) => void;
  onSubmitRequestAsync?: (
    payload: AsyncGuestRequestPayload
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onToggleDndAsync?: (
    nextDnd: boolean
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onUploadPhotoAsync?: (
    blob: Blob,
    contentType: string
  ) => Promise<{ ok: true; path: string } | { ok: false; errorMessage: string }>;
  onPendingSelectionChange?: (hasSelection: boolean) => void;
}

const AMENITY_ICONS: Record<string, typeof Bed> = {
  pillows: Bed,
  towels: Shirt,
  iron: Flame,
  water: Droplets,
  tray_pickup: ConciergeBell,
  ice: Snowflake,
  cutlery: Utensils,
  prayer: MoonStar,
  clean: BedDouble,
};

const QUICK_AMENITIES = QUICK_AMENITY_DEFINITIONS.map((def) => ({
  ...def,
  icon: AMENITY_ICONS[def.id] ?? ConciergeBell,
}));

const DELIVERY_PREF_KEYS: DeliveryPreferenceKey[] = [
  "leave_at_door",
  "in_15_min",
  "when_convenient",
];

const MAINT_CATEGORIES: Array<{
  key: "ac" | "lighting" | "plumbing" | "tv_wifi" | "other";
  icon: typeof Wind;
  label: LocalizedText;
}> = [
  { key: "ac", icon: Wind, label: { ar: "التكييف", en: "AC", fr: "Climatisation", tr: "Klima" } },
  { key: "lighting", icon: Lightbulb, label: { ar: "الإضاءة", en: "Lighting", fr: "Éclairage", tr: "Aydınlatma" } },
  { key: "plumbing", icon: Droplets, label: { ar: "السباكة", en: "Plumbing", fr: "Plomberie", tr: "Tesisat" } },
  { key: "tv_wifi", icon: Tv, label: { ar: "تلفاز / واي فاي", en: "TV / Wi-Fi", fr: "TV / Wi-Fi", tr: "TV / Wi-Fi" } },
  { key: "other", icon: Wrench, label: { ar: "أخرى", en: "Other", fr: "Autre", tr: "Diğer" } },
];

async function compressPhotoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 720;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function compressPhotoToBlob(
  file: File
): Promise<{ blob: Blob; contentType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1200;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({
            blob: file,
            contentType: file.type || "image/jpeg",
          });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("IMAGE_COMPRESS_FAILED"));
              return;
            }
            resolve({ blob, contentType: "image/jpeg" });
          },
          "image/jpeg",
          0.78
        );
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function QuickRequestsAndMaintenance({
  room,
  mode = "all",
  onFeedback,
  onSubmitRequestAsync,
  onToggleDndAsync,
  onUploadPhotoAsync,
  onPendingSelectionChange,
}: QuickRequestsAndMaintenanceProps) {
  const { submitRequest, toggleRoomDnd } = useHotelStore();
  const { t, loc, lang } = useLanguage();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const isAr = lang === "ar";
  const isRemoteUpload = Boolean(onUploadPhotoAsync);

  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({});
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [deliveryPref, setDeliveryPref] = useState<DeliveryPreferenceKey | null>(null);
  const [serviceNote, setServiceNote] = useState("");
  const [submittingQuick, setSubmittingQuick] = useState(false);
  const [recentlySentIds, setRecentlySentIds] = useState<string[]>([]);
  const sentTimerRef = useRef<number | null>(null);

  const [maintCategory, setMaintCategory] = useState<
    "ac" | "lighting" | "plumbing" | "tv_wifi" | "other"
  >("ac");
  const [maintNote, setMaintNote] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoBlobInfo, setPhotoBlobInfo] = useState<{
    blob: Blob;
    contentType: string;
    previewUrl: string;
  } | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingMaint, setSubmittingMaint] = useState(false);
  const [dndBusy, setDndBusy] = useState(false);
  const [optimisticDnd, setOptimisticDnd] = useState<boolean | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const selectedEntries = useMemo(
    () =>
      QUICK_AMENITIES.filter((item) => (selectedItems[item.id] ?? 0) > 0).map(
        (item) => ({
          item,
          qty: selectedItems[item.id] ?? 0,
        })
      ),
    [selectedItems]
  );

  const totalUnits = useMemo(
    () => selectedEntries.reduce((sum, entry) => sum + entry.qty, 0),
    [selectedEntries]
  );

  useEffect(() => {
    onPendingSelectionChange?.(selectedEntries.length > 0);
  }, [selectedEntries.length, onPendingSelectionChange]);

  useEffect(() => {
    return () => {
      onPendingSelectionChange?.(false);
    };
  }, [onPendingSelectionChange]);

  useEffect(() => {
    if (!detailsOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDetailsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [detailsOpen]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      if (sentTimerRef.current !== null) {
        window.clearTimeout(sentTimerRef.current);
        sentTimerRef.current = null;
      }
    };
  }, []);

  const clearRemotePhoto = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPhotoBlobInfo(null);
  };

  const serverDnd = room.status === "do_not_disturb";
  const isDnd = optimisticDnd !== null ? optimisticDnd : serverDnd;

  useEffect(() => {
    if (optimisticDnd !== null && optimisticDnd === serverDnd) {
      setOptimisticDnd(null);
    }
  }, [serverDnd, optimisticDnd]);

  const handleToggleAmenity = (id: string) => {
    if (submittingQuick) return;
    setSelectedItems((prev) => {
      const next = toggleAmenitySelection(prev, id);
      if (Object.keys(next).length === 0) {
        setDetailsOpen(false);
      }
      return next;
    });
  };

  const handleAdjustQty = (id: string, delta: number, maxQty = 5) => {
    if (submittingQuick) return;
    setSelectedItems((prev) => {
      const next = adjustAmenityQuantity(prev, id, delta, maxQty);
      if (Object.keys(next).length === 0) {
        setDetailsOpen(false);
      }
      return next;
    });
  };

  const handleClearSelection = () => {
    if (submittingQuick) return;
    setSelectedItems({});
    setDetailsOpen(false);
    setDeliveryPref(null);
    setServiceNote("");
  };

  const markRecentlySent = (ids: string[]) => {
    if (ids.length === 0) return;
    setRecentlySentIds(ids);
    if (sentTimerRef.current !== null) {
      window.clearTimeout(sentTimerRef.current);
    }
    sentTimerRef.current = window.setTimeout(() => {
      setRecentlySentIds([]);
      sentTimerRef.current = null;
    }, 2200);
  };

  const handleConfirmQuickRequests = async () => {
    if (submittingQuick || selectedEntries.length === 0) return;

    const payloads = buildDepartmentServicePayloads(selectedItems, lang, {
      deliveryPref,
      note: serviceNote,
    });
    if (payloads.length === 0) return;

    setSubmittingQuick(true);
    const succeededDepts: RequestDepartment[] = [];
    const succeededItemIds: string[] = [];
    let firstError: string | null = null;

    try {
      for (const payload of payloads) {
        if (onSubmitRequestAsync) {
          const result = await onSubmitRequestAsync({
            kind: "quick_request",
            department: payload.department,
            title: payload.title,
            originalText: payload.originalText,
          });
          if (!result.ok) {
            firstError = firstError ?? (result.errorMessage || t("guest.requestFailed"));
            continue;
          }
          succeededDepts.push(payload.department);
          succeededItemIds.push(...payload.itemIds);
        } else {
          const outcome = submitRequest({
            roomNumber: room.roomNumber,
            kind: "quick_request",
            department: payload.department,
            title: payload.title,
            originalLang: lang,
            originalText: payload.originalText,
          });
          if (!outcome.ok) {
            if (outcome.errorCode === "rate_limit_burst") {
              firstError =
                firstError ??
                t("security.rateBurst").replace(
                  "{s}",
                  String(outcome.retryAfterSeconds ?? 15)
                );
            } else if (outcome.errorCode === "rate_limit_duplicate") {
              firstError =
                firstError ??
                t("security.rateDuplicate").replace(
                  "{s}",
                  String(outcome.retryAfterSeconds ?? 10)
                );
            } else {
              firstError = firstError ?? t("guest.requestFailed");
            }
            continue;
          }
          succeededDepts.push(payload.department);
          succeededItemIds.push(...payload.itemIds);
        }
      }

      if (succeededItemIds.length > 0) {
        setSelectedItems((prev) => {
          const next = { ...prev };
          for (const id of succeededItemIds) {
            delete next[id];
          }
          return next;
        });
        markRecentlySent(succeededItemIds);
      }

      if (!firstError && succeededDepts.length > 0) {
        setDeliveryPref(null);
        setServiceNote("");
        setDetailsOpen(false);
        const deptNames = Array.from(new Set(succeededDepts))
          .map((d) => t(`dept.${d}`))
          .join(isAr ? " و " : " & ");
        onFeedback(`${t("requests.sentTo")} ${deptNames}`, "success", true);
      } else if (firstError) {
        onFeedback(firstError, "error");
      }
    } finally {
      setSubmittingQuick(false);
    }
  };

  const handleDndToggle = async () => {
    if (dndBusy) return;
    const nextDnd = !isDnd;

    if (onToggleDndAsync) {
      setOptimisticDnd(nextDnd);
      setDndBusy(true);
      try {
        const res = await onToggleDndAsync(nextDnd);
        if (!res.ok) {
          setOptimisticDnd(null);
          onFeedback(res.errorMessage || t("guest.dndFailed"), "error");
          return;
        }
        onFeedback(nextDnd ? t("requests.dndOnToast") : t("requests.dndOffToast"), "success");
      } finally {
        setDndBusy(false);
      }
      return;
    }

    toggleRoomDnd(room.roomNumber);
    onFeedback(nextDnd ? t("requests.dndOnToast") : t("requests.dndOffToast"), "success");
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (isRemoteUpload) {
      try {
        const compressed = await compressPhotoToBlob(file);
        if (compressed.blob.size > MAX_MAINTENANCE_PHOTO_BYTES) {
          onFeedback(t("guest.photoTooLarge"), "error");
          return;
        }
        clearRemotePhoto();
        const previewUrl = URL.createObjectURL(compressed.blob);
        previewUrlRef.current = previewUrl;
        setPhotoBlobInfo({
          blob: compressed.blob,
          contentType: compressed.contentType,
          previewUrl,
        });
      } catch {
        onFeedback(t("guest.photoUploadFailed"), "error");
      }
      return;
    }

    try {
      const compressed = await compressPhotoToDataUrl(file);
      setPhotoDataUrl(compressed);
    } catch {
      // Ignore invalid image files
    }
  };

  const handleMaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingMaint || uploadingPhoto) return;

    const catMeta = MAINT_CATEGORIES.find((c) => c.key === maintCategory)!;
    const text =
      maintNote.trim() ||
      (isAr
        ? `بلاغ صيانة بخصوص: ${loc(catMeta.label)}`
        : `Maintenance issue: ${loc(catMeta.label)}`);
    const title: LocalizedText = {
      ar: `صيانة: ${catMeta.label.ar}`,
      en: `Maintenance: ${catMeta.label.en}`,
      fr: `Maintenance : ${catMeta.label.fr ?? catMeta.label.en}`,
      tr: `Teknik: ${catMeta.label.tr ?? catMeta.label.en}`,
    };

    if (onSubmitRequestAsync) {
      setSubmittingMaint(true);
      try {
        let photoPath: string | undefined;
        if (photoBlobInfo && onUploadPhotoAsync) {
          setUploadingPhoto(true);
          try {
            const uploadRes = await onUploadPhotoAsync(
              photoBlobInfo.blob,
              photoBlobInfo.contentType
            );
            if (!uploadRes.ok) {
              onFeedback(uploadRes.errorMessage || t("guest.photoUploadFailed"), "error");
              return;
            }
            photoPath = uploadRes.path;
          } finally {
            setUploadingPhoto(false);
          }
        }

        const result = await onSubmitRequestAsync({
          kind: "maintenance",
          department: "maintenance",
          title,
          originalText: text,
          maintenanceCategory: maintCategory,
          photoPath,
        });

        if (!result.ok) {
          onFeedback(result.errorMessage || t("guest.requestFailed"), "error");
          return;
        }

        setMaintNote("");
        clearRemotePhoto();
        onFeedback(`${t("requests.sentTo")} ${t("dept.maintenance")}`, "success", true);
      } finally {
        setSubmittingMaint(false);
      }
      return;
    }

    const outcome = submitRequest({
      roomNumber: room.roomNumber,
      kind: "maintenance",
      department: "maintenance",
      title,
      originalLang: lang,
      originalText: text,
      maintenanceCategory: maintCategory,
      photoDataUrl,
    });

    if (!outcome.ok) {
      if (outcome.errorCode === "rate_limit_burst") {
        onFeedback(
          t("security.rateBurst").replace("{s}", String(outcome.retryAfterSeconds ?? 15)),
          "error"
        );
      } else if (outcome.errorCode === "rate_limit_duplicate") {
        onFeedback(
          t("security.rateDuplicate").replace(
            "{s}",
            String(outcome.retryAfterSeconds ?? 10)
          ),
          "error"
        );
      }
      return;
    }

    setMaintNote("");
    setPhotoDataUrl(undefined);
    onFeedback(`${t("requests.sentTo")} ${t("dept.maintenance")}`, "success", true);
  };

  const activePreviewUrl = isRemoteUpload ? photoBlobInfo?.previewUrl : photoDataUrl;

  const showServices = mode === "all" || mode === "services";
  const showMaintenance = mode === "all" || mode === "maintenance";
  const hasSelection = showServices && selectedEntries.length > 0;
  const summaryLabel = selectedEntries
    .map(({ item, qty }) => (qty > 1 ? `${loc(item.title)} × ${qty}` : loc(item.title)))
    .join(isAr ? "، " : ", ");
  const singleEntryDept =
    selectedEntries.length === 1 ? t(`dept.${selectedEntries[0].item.department}`) : null;

  return (
    <div className={`space-y-4 ${hasSelection ? "pb-36" : ""}`}>
      {showServices && (
        <>
          {/* Live DND Toggle */}
          <section className="surface-card squircle-card p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] transition ${
                    isDnd
                      ? "bg-rose-500/15 text-rose-500"
                      : "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  }`}
                >
                  <BellOff className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t("requests.dndTitle")}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isDnd}
                disabled={dndBusy}
                onClick={handleDndToggle}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition disabled:opacity-60 ${
                  isDnd ? "bg-rose-500" : "bg-[var(--border-strong)]"
                }`}
              >
                <span
                  className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                    isDnd
                      ? "translate-x-6 rtl:-translate-x-6"
                      : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Select-Then-Confirm Suite Requests */}
          <section className="surface-card squircle-card p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t("requests.quickTitle")}
              </h3>
              {hasSelection ? (
                <button
                  type="button"
                  disabled={submittingQuick}
                  onClick={handleClearSelection}
                  className="text-[11px] font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] disabled:opacity-50"
                >
                  <span className="tabular-nums">
                    {t("requests.selectedCount").replace("{n}", String(totalUnits))}
                  </span>
                  <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                  <span className="underline underline-offset-2">
                    {t("requests.clearSelection")}
                  </span>
                </button>
              ) : (
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  {t("requests.selectHint")}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {QUICK_AMENITIES.map((item) => {
                const Icon = item.icon;
                const qty = selectedItems[item.id] ?? 0;
                const isSelected = qty > 0;
                const isRecentlySent = !isSelected && recentlySentIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={submittingQuick}
                    onClick={() => handleToggleAmenity(item.id)}
                    className={`relative flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-[16px] border p-3 text-center transition active:scale-[0.98] disabled:opacity-60 ${
                      isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-xs"
                        : isRecentlySent
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--accent-soft)]"
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute end-2.5 top-2.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-[10px] font-bold text-[var(--accent-primary-ink)] tabular-nums">
                        {qty > 1 ? qty : <Check className="h-3 w-3" />}
                      </span>
                    )}
                    {isRecentlySent ? (
                      <Check className="h-5 w-5" />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                    <span className="text-xs font-semibold leading-tight">
                      {loc(item.title)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Docked Concierge Confirmation Tray (portal-mounted so Framer Motion transforms never break fixed positioning) */}
          {typeof document !== "undefined" &&
            createPortal(
              <>
                <AnimatePresence>
                  {hasSelection && detailsOpen && (
                    <motion.div
                      key="service-tray-backdrop"
                      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      onClick={() => setDetailsOpen(false)}
                      aria-hidden="true"
                      className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px]"
                    />
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {hasSelection && (
                    <motion.div
                      key="service-confirm-tray"
                      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.01 }
                          : { type: "spring", stiffness: 420, damping: 32 }
                      }
                      role="region"
                      aria-label={t("requests.quickTitle")}
                      className="fixed inset-x-3 bottom-[84px] z-40 mx-auto max-w-[456px]"
                    >
                      <div className="surface-elevated rounded-[20px] border border-[var(--border-strong)] p-3.5 shadow-[var(--shadow-float)]">
                        <AnimatePresence initial={false}>
                          {detailsOpen && (
                            <motion.div
                              key="service-tray-details"
                              initial={
                                prefersReducedMotion
                                  ? { opacity: 1 }
                                  : { opacity: 0, height: 0 }
                              }
                              animate={{ opacity: 1, height: "auto" }}
                              exit={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : { opacity: 0, height: 0 }
                              }
                              transition={{ duration: prefersReducedMotion ? 0.01 : 0.2 }}
                              className="overflow-hidden"
                            >
                              <div className="mb-3 space-y-3 border-b border-[var(--border-hairline)] pb-3">
                                <div className="max-h-[34vh] space-y-2 overflow-y-auto pe-0.5">
                                  {selectedEntries.map(({ item, qty }) => {
                                    const Icon = item.icon;
                                    const maxQty = item.maxQty ?? 5;
                                    return (
                                      <div
                                        key={item.id}
                                        className="flex items-center justify-between gap-2.5 rounded-[12px] bg-[var(--bg-muted)]/70 px-3 py-2"
                                      >
                                        <div className="flex min-w-0 items-center gap-2.5">
                                          <Icon className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                                          <div className="min-w-0">
                                            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                              {loc(item.title)}
                                            </p>
                                            <p className="truncate text-[10px] text-[var(--text-muted)]">
                                              {t(`dept.${item.department}`)}
                                            </p>
                                          </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1.5">
                                          {item.countable && (
                                            <div className="flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5">
                                              <button
                                                type="button"
                                                disabled={submittingQuick}
                                                onClick={() => handleAdjustQty(item.id, -1, maxQty)}
                                                aria-label={`${t("common.delete")} ${loc(item.title)}`}
                                                className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] disabled:opacity-50"
                                              >
                                                <Minus className="h-3.5 w-3.5" />
                                              </button>
                                              <span className="min-w-[18px] text-center text-xs font-bold tabular-nums text-[var(--text-primary)]">
                                                {qty}
                                              </span>
                                              <button
                                                type="button"
                                                disabled={submittingQuick || qty >= maxQty}
                                                onClick={() => handleAdjustQty(item.id, 1, maxQty)}
                                                aria-label={`${t("dining.addToCart")} ${loc(item.title)}`}
                                                className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] disabled:opacity-40"
                                              >
                                                <Plus className="h-3.5 w-3.5" />
                                              </button>
                                            </div>
                                          )}
                                          <button
                                            type="button"
                                            disabled={submittingQuick}
                                            onClick={() => handleToggleAmenity(item.id)}
                                            aria-label={`${t("common.cancel")} ${loc(item.title)}`}
                                            className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)] disabled:opacity-50"
                                          >
                                            <X className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                <div className="space-y-1.5">
                                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                                    {t("requests.timingLabel")}
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {DELIVERY_PREF_KEYS.map((prefKey) => {
                                      const active = deliveryPref === prefKey;
                                      return (
                                        <button
                                          key={prefKey}
                                          type="button"
                                          aria-pressed={active}
                                          disabled={submittingQuick}
                                          onClick={() =>
                                            setDeliveryPref((prev) =>
                                              prev === prefKey ? null : prefKey
                                            )
                                          }
                                          className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                                            active
                                              ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                                              : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                                          }`}
                                        >
                                          {loc(DELIVERY_PREFERENCE_LABELS[prefKey])}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <input
                                  type="text"
                                  maxLength={140}
                                  value={serviceNote}
                                  disabled={submittingQuick}
                                  onChange={(e) => setServiceNote(e.target.value)}
                                  placeholder={t("requests.notePlaceholder")}
                                  className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] disabled:opacity-60"
                                />
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {/* Compact Summary & Explicit Confirm Action */}
                        <div className="flex items-center justify-between gap-2 pb-2.5">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                              {summaryLabel}
                            </p>
                            {singleEntryDept && (
                              <p className="truncate text-[10px] text-[var(--text-muted)]">
                                {singleEntryDept}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              disabled={submittingQuick}
                              aria-expanded={detailsOpen}
                              onClick={() => setDetailsOpen((prev) => !prev)}
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-50"
                            >
                              <span>
                                {detailsOpen
                                  ? t("requests.hideOptions")
                                  : t("requests.customizeBtn")}
                              </span>
                              {detailsOpen ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronUp className="h-3.5 w-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={submittingQuick}
                              onClick={handleClearSelection}
                              aria-label={t("requests.clearSelection")}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-50"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={submittingQuick}
                          onClick={() => void handleConfirmQuickRequests()}
                          className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] py-3 text-sm font-bold disabled:opacity-50"
                        >
                          {submittingQuick && <Loader2 className="h-4 w-4 animate-spin" />}
                          <span>
                            {submittingQuick
                              ? t("requests.sending")
                              : totalUnits === 1
                              ? t("requests.confirmSingle")
                              : t("requests.confirmMultiple").replace(
                                  "{n}",
                                  String(totalUnits)
                                )}
                          </span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>,
              document.body
            )}
        </>
      )}

      {showMaintenance && (
        <section className="surface-card squircle-card p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t("requests.maintTitle")}
            </h3>
          </div>

        <form onSubmit={handleMaintSubmit} className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {MAINT_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = maintCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setMaintCategory(cat.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "btn-primary"
                      : "border border-[var(--border-strong)] text-[var(--text-secondary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{loc(cat.label)}</span>
                </button>
              );
            })}
          </div>

          <textarea
            rows={2}
            value={maintNote}
            onChange={(e) => setMaintNote(e.target.value)}
            placeholder={t("requests.maintPlaceholder")}
            className="w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] border border-[var(--border-strong)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)]">
              <Camera className="h-4 w-4" />
              <span>{t("requests.attachPhoto")}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>

            {activePreviewUrl && (
              <div className="flex items-center gap-2">
                <img
                  src={activePreviewUrl}
                  alt="Attached maintenance preview"
                  className="h-10 w-10 rounded-[10px] object-cover ring-1 ring-black/10"
                />
                <button
                  type="button"
                  disabled={submittingMaint || uploadingPhoto}
                  onClick={() => {
                    if (isRemoteUpload) clearRemotePhoto();
                    else setPhotoDataUrl(undefined);
                  }}
                  className="text-xs font-medium text-red-500 disabled:opacity-50"
                >
                  {t("common.delete")}
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submittingMaint || uploadingPhoto}
            className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] py-3 text-sm font-semibold disabled:opacity-50"
          >
            {(submittingMaint || uploadingPhoto) && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            <span>
              {uploadingPhoto ? t("guest.uploadingPhoto") : t("requests.maintSubmit")}
            </span>
          </button>
        </form>
        </section>
      )}
    </div>
  );
}
