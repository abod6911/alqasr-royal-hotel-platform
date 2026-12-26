import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  QrCode,
  Unlock,
  Wrench,
  X,
} from "lucide-react";
import { QrCodeCanvas } from "../../components/QrCodeCanvas";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { copyToClipboard } from "../../utils/wifi";
import type { Room, RoomStatus, StaffRole } from "../../types/hotel";

interface RoomStatusGridProps {
  role?: StaffRole;
}

const ALL_STATUSES: RoomStatus[] = [
  "available",
  "occupied",
  "pending_payment",
  "needs_cleaning",
  "do_not_disturb",
  "under_maintenance",
];

function statusStyle(status: RoomStatus): string {
  switch (status) {
    case "available":
      return "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25";
    case "occupied":
      return "bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25";
    case "pending_payment":
      return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
    case "needs_cleaning":
      return "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30";
    case "do_not_disturb":
      return "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30";
    case "under_maintenance":
      return "bg-zinc-500/20 text-zinc-600 dark:text-zinc-300 border-zinc-500/35";
  }
}

export function RoomStatusGrid({ role = "manager" }: RoomStatusGridProps) {
  const { state, setRoomStatus, updateRoomPin } = useHotelStore();
  const { t, loc, lang } = useLanguage();
  const isAr = lang === "ar";
  const isHousekeeping = role === "housekeeping";

  const [statusFilter, setStatusFilter] = useState<RoomStatus | "all">("all");
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const selectedRoom: Room | null = useMemo(() => {
    if (!selectedRoomNumber) return null;
    return state.rooms.find((r) => r.roomNumber === selectedRoomNumber) ?? null;
  }, [state.rooms, selectedRoomNumber]);

  const filteredRooms = useMemo(() => {
    return state.rooms.filter(
      (r) => statusFilter === "all" || r.status === statusFilter
    );
  }, [state.rooms, statusFilter]);

  const getCategoryName = (categoryId: string) => {
    const cat = state.categories.find((c) => c.id === categoryId);
    return cat ? loc(cat.name) : "";
  };

  const getRoomPortalUrl = (roomNumber: string) => {
    if (typeof window === "undefined") return `/room/${roomNumber}`;
    return `${window.location.origin}/room/${roomNumber}`;
  };

  const handleCopyUrl = async (url: string) => {
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    }
  };

  return (
    <div className="space-y-4">
      {/* Status Summary Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            statusFilter === "all"
              ? "btn-primary"
              : "surface-card text-[var(--text-secondary)]"
          }`}
        >
          {isAr ? "الكل" : "All"} ({state.rooms.length})
        </button>

        {ALL_STATUSES.map((st) => {
          const count = state.rooms.filter((r) => r.status === st).length;
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "btn-primary"
                  : "surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t(`status.${st}`)} ({count})
            </button>
          );
        })}
      </div>

      {/* Room Cards Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredRooms.map((room) => {
          const isMaint = room.status === "under_maintenance";
          const activeRequestsCount = state.requests.filter(
            (req) =>
              req.roomNumber === room.roomNumber &&
              req.status !== "completed" &&
              req.status !== "approved" &&
              req.status !== "declined"
          ).length;

          return (
            <div
              key={room.id}
              className="surface-card squircle-card flex flex-col justify-between p-4 transition hover:border-[var(--border-strong)]"
            >
              <button
                type="button"
                onClick={() => setSelectedRoomNumber(room.roomNumber)}
                className="text-start"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                      #{room.roomNumber}
                    </span>
                    <p className="text-xs text-[var(--text-muted)]">
                      {getCategoryName(room.categoryId)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusStyle(
                      room.status
                    )}`}
                  >
                    {t(`status.${room.status}`)}
                  </span>
                </div>

                {!isHousekeeping && room.guestName && (
                  <p className="mt-2.5 truncate text-xs font-medium text-[var(--text-secondary)]">
                    {room.guestName}
                  </p>
                )}

                {activeRequestsCount > 0 && (
                  <p className="mt-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    {activeRequestsCount}{" "}
                    {isAr ? "طلبات نشطة" : "active requests"}
                  </p>
                )}
              </button>

              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                {isHousekeeping ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setRoomStatus(room.roomNumber, "needs_cleaning")}
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-[10px] px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        room.status === "needs_cleaning"
                          ? "bg-orange-500 text-white"
                          : "bg-orange-500/12 text-orange-700 hover:bg-orange-500/20 dark:text-orange-300"
                      }`}
                    >
                      <span>{isAr ? "تحتاج تنظيف" : "Needs Clean"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomStatus(room.roomNumber, "available")}
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-[10px] px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        room.status === "available"
                          ? "bg-emerald-600 text-white"
                          : "bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isAr ? "جاهزة" : "Ready"}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setSelectedRoomNumber(room.roomNumber)}
                      className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)]"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>{isAr ? "QR وإدارة" : "QR & Details"}</span>
                    </button>

                    {/* One-Click Maintenance Lock / Unlock */}
                    <button
                      type="button"
                      onClick={() =>
                        setRoomStatus(
                          room.roomNumber,
                          isMaint ? "available" : "under_maintenance"
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        isMaint
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-zinc-500/12 text-[var(--text-secondary)] hover:bg-red-500/12 hover:text-red-500"
                      }`}
                    >
                      {isMaint ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" />
                          <span>{isAr ? "فتح الغرفة" : "Reopen"}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          <span>{isAr ? "قفل صيانة" : "Maint. Lock"}</span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Room Inspector Modal */}
      {selectedRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="surface-elevated squircle-lg max-h-[90vh] w-full max-w-lg overflow-y-auto p-5">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  {t("common.room")} #{selectedRoom.roomNumber}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {getCategoryName(selectedRoom.categoryId)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoomNumber(null)}
                className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Status Selector */}
            <div className="mt-4">
              <label className="mb-2 block text-xs font-bold text-[var(--text-secondary)]">
                {isAr ? "تحديث حالة الغرفة" : "Room Status"}
              </label>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {ALL_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRoomStatus(selectedRoom.roomNumber, st)}
                    className={`rounded-[11px] border px-2.5 py-2 text-xs font-semibold transition ${
                      selectedRoom.status === st
                        ? "btn-primary border-transparent"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {t(`status.${st}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Room PIN Control & QR (hidden for housekeeping) */}
            {!isHousekeeping && (
              <>
                <div className="mt-4 flex items-center justify-between gap-3 rounded-[14px] bg-[var(--bg-muted)] p-3.5">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[var(--accent-gold)]" />
                    <div>
                      <span className="block text-xs font-bold text-[var(--text-primary)]">
                        {isAr ? "رمز PIN للغرفة" : "Room Security PIN"}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {isAr ? "للموافقة على الطلبات المدفوعة" : "For optional paid-order verification"}
                      </span>
                    </div>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    value={selectedRoom.pinCode}
                    onChange={(e) =>
                      updateRoomPin(
                        selectedRoom.roomNumber,
                        e.target.value.replace(/\D/g, "").slice(0, 4)
                      )
                    }
                    className="w-20 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-center font-mono text-sm font-bold text-[var(--text-primary)] outline-none"
                  />
                </div>

                {/* Dedicated QR Code & NFC URL */}
                <div className="mt-4 flex flex-col items-center gap-3 rounded-[18px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  <QrCodeCanvas
                    value={getRoomPortalUrl(selectedRoom.roomNumber)}
                    size={164}
                    showDownload
                    downloadName={`room-${selectedRoom.roomNumber}-qr.png`}
                    downloadLabel={isAr ? "تحميل QR للطباعة" : "Download Print QR"}
                  />

                  <div className="flex w-full items-center gap-2 rounded-[12px] bg-[var(--bg-muted)] px-3 py-2">
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[var(--text-secondary)]">
                      {getRoomPortalUrl(selectedRoom.roomNumber)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(getRoomPortalUrl(selectedRoom.roomNumber))}
                      className="inline-flex shrink-0 items-center gap-1 rounded-[8px] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold shadow-xs"
                    >
                      {copiedUrl ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedUrl ? t("common.copied") : "NFC URL"}</span>
                    </button>
                  </div>

                  <Link
                    to={`/room/${selectedRoom.roomNumber}`}
                    className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[12px] py-2.5 text-xs font-semibold"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>
                      {isAr
                        ? `فتح بوابة الغرفة #${selectedRoom.roomNumber}`
                        : `Open Guest Portal #${selectedRoom.roomNumber}`}
                    </span>
                  </Link>
                </div>
              </>
            )}

            {/* Room Active Requests */}
            <div className="mt-4">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                <Wrench className="h-3.5 w-3.5" />
                <span>{isAr ? "طلبات الغرفة" : "Room Requests"}</span>
              </h4>
              <div className="space-y-2">
                {state.requests
                  .filter(
                    (r) =>
                      r.roomNumber === selectedRoom.roomNumber &&
                      (!isHousekeeping || r.department === "housekeeping")
                  )
                  .slice(0, 4)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-[12px] bg-[var(--bg-muted)] px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium">{loc(r.title)}</span>
                      <span className="shrink-0 font-semibold text-[var(--text-muted)]">
                        {t(`tracker.${r.status}`)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
