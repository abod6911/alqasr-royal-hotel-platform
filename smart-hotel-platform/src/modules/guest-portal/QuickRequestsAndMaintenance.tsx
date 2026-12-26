import React, { useEffect, useRef, useState } from "react";
import {
  Bed,
  BedDouble,
  BellOff,
  Camera,
  Check,
  ConciergeBell,
  Droplets,
  Flame,
  Lightbulb,
  Loader2,
  MoonStar,
  Shirt,
  Snowflake,
  Tv,
  Utensils,
  Wind,
  Wrench,
} from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { MAX_MAINTENANCE_PHOTO_BYTES } from "../../services/supabaseGuestService";
import type { LocalizedText, RequestDepartment, Room } from "../../types/hotel";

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
}

const QUICK_AMENITIES: Array<{
  id: string;
  icon: typeof Bed;
  department: RequestDepartment;
  title: LocalizedText;
}> = [
  {
    id: "pillows",
    icon: Bed,
    department: "housekeeping",
    title: { ar: "وسائد إضافية", en: "Extra Pillows", fr: "Oreillers supplémentaires", tr: "Ekstra Yastık" },
  },
  {
    id: "towels",
    icon: Shirt,
    department: "housekeeping",
    title: { ar: "مناشف نظيفة", en: "Fresh Towels", fr: "Serviettes propres", tr: "Temiz Havlu" },
  },
  {
    id: "iron",
    icon: Flame,
    department: "housekeeping",
    title: { ar: "مكواة وطاولة كي", en: "Iron & Board", fr: "Fer et planche à repasser", tr: "Ütü ve Ütü Masası" },
  },
  {
    id: "water",
    icon: Droplets,
    department: "room_service",
    title: { ar: "مياه شرب", en: "Drinking Water", fr: "Eau potable", tr: "İçme Suyu" },
  },
  {
    id: "tray_pickup",
    icon: ConciergeBell,
    department: "room_service",
    title: { ar: "سحب صينية الطعام", en: "Clear Dining Tray", fr: "Débarrasser le plateau", tr: "Tepsi Topla" },
  },
  {
    id: "ice",
    icon: Snowflake,
    department: "room_service",
    title: { ar: "مكعبات ثلج", en: "Ice Bucket", fr: "Seau à glace", tr: "Buz Kovası" },
  },
  {
    id: "cutlery",
    icon: Utensils,
    department: "room_service",
    title: { ar: "أدوات مائدة وكؤوس", en: "Cutlery & Glasses", fr: "Couverts et verres", tr: "Çatal Bıçak & Bardak" },
  },
  {
    id: "prayer",
    icon: MoonStar,
    department: "housekeeping",
    title: { ar: "سجادة صلاة", en: "Prayer Mat", fr: "Tapis de prière", tr: "Seccade" },
  },
  {
    id: "clean",
    icon: BedDouble,
    department: "housekeeping",
    title: { ar: "تنظيف الغرفة الآن", en: "Clean Room Now", fr: "Nettoyer la chambre maintenant", tr: "Odayı Şimdi Temizle" },
  },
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
}: QuickRequestsAndMaintenanceProps) {
  const { submitRequest, toggleRoomDnd } = useHotelStore();
  const { t, loc, lang } = useLanguage();
  const isAr = lang === "ar";
  const isRemoteUpload = Boolean(onUploadPhotoAsync);

  const [justRequestedId, setJustRequestedId] = useState<string | null>(null);
  const [submittingQuickId, setSubmittingQuickId] = useState<string | null>(null);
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

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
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

  const handleQuickAmenity = async (item: (typeof QUICK_AMENITIES)[number]) => {
    if (submittingQuickId) return;

    if (onSubmitRequestAsync) {
      setSubmittingQuickId(item.id);
      try {
        const result = await onSubmitRequestAsync({
          kind: "quick_request",
          department: item.department,
          title: item.title,
          originalText: loc(item.title),
        });
        if (!result.ok) {
          onFeedback(result.errorMessage || t("guest.requestFailed"), "error");
          return;
        }
        setJustRequestedId(item.id);
        window.setTimeout(() => setJustRequestedId(null), 1600);
        onFeedback(`${t("requests.sentTo")} ${t(`dept.${item.department}`)}`, "success", true);
      } finally {
        setSubmittingQuickId(null);
      }
      return;
    }

    const outcome = submitRequest({
      roomNumber: room.roomNumber,
      kind: "quick_request",
      department: item.department,
      title: item.title,
      originalLang: lang,
      originalText: loc(item.title),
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
    setJustRequestedId(item.id);
    window.setTimeout(() => setJustRequestedId(null), 1600);
    onFeedback(`${t("requests.sentTo")} ${t(`dept.${item.department}`)}`, "success", true);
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

  return (
    <div className="space-y-4">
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

          {/* One-Tap Quick Requests */}
          <section className="surface-card squircle-card p-4">
            <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
              {t("requests.quickTitle")}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {QUICK_AMENITIES.map((item) => {
                const Icon = item.icon;
                const done = justRequestedId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={submittingQuickId !== null}
                    onClick={() => handleQuickAmenity(item)}
                    className={`flex min-h-[86px] flex-col items-center justify-center gap-2 rounded-[16px] border p-3 text-center transition active:scale-95 disabled:opacity-60 ${
                      done
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                    }`}
                  >
                    {submittingQuickId === item.id ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : done ? (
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
