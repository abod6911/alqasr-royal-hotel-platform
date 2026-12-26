import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Printer,
  QrCode,
  Unlock,
  Wrench,
  X,
} from "lucide-react";
import { QrCodeCanvas } from "../../components/QrCodeCanvas";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  buildWelcomeSlipUrl,
  validateCheckInDates,
  type StaffAuthRole,
} from "../../services/supabaseStaffHelpers";
import { copyToClipboard } from "../../utils/wifi";
import type { Room, RoomStatus, StaffRole } from "../../types/hotel";
import type { CheckinRoomSessionResult } from "../../types/supabase";

interface RoomStatusGridProps {
  role?: StaffRole;
  authRole?: StaffAuthRole;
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

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

export function RoomStatusGrid({ role = "manager", authRole }: RoomStatusGridProps) {
  const {
    state,
    dataMode,
    routePrefix,
    activeStaySessions,
    setRoomStatus,
    updateRoomPin,
    checkinRoom,
    checkoutRoom,
  } = useHotelStore();
  const isSupabaseMode = dataMode === "supabase";
  const { t, loc, lang } = useLanguage();
  const isAr = lang === "ar";
  const isHousekeeping = role === "housekeeping";
  const canManageStaySessions =
    isSupabaseMode &&
    (authRole === "super_admin" ||
      authRole === "manager" ||
      authRole === "reception" ||
      (!authRole && (role === "manager" || role === "reception")));

  const [statusFilter, setStatusFilter] = useState<RoomStatus | "all">("all");
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Supabase Check-In / Check-Out & One-Time Welcome Slip state
  const [checkInGuestName, setCheckInGuestName] = useState("");
  const [checkInDate, setCheckInDate] = useState(todayIso);
  const [checkOutDate, setCheckOutDate] = useState(() => addDaysIso(2));
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInError, setCheckInError] = useState("");
  const [checkInBusy, setCheckInBusy] = useState(false);
  const [checkOutConfirmOpen, setCheckOutConfirmOpen] = useState(false);
  const [checkOutBusy, setCheckOutBusy] = useState(false);
  const [welcomeSlip, setWelcomeSlip] = useState<{
    result: CheckinRoomSessionResult;
    guestName: string;
    checkOutDate: string;
  } | null>(null);
  const [copiedSlipPin, setCopiedSlipPin] = useState(false);
  const [copiedSlipLink, setCopiedSlipLink] = useState(false);

  const selectedRoom: Room | null = useMemo(() => {
    if (!selectedRoomNumber) return null;
    return state.rooms.find((r) => r.roomNumber === selectedRoomNumber) ?? null;
  }, [state.rooms, selectedRoomNumber]);

  const activeSessionForSelected = useMemo(() => {
    if (!selectedRoom) return null;
    return activeStaySessions.find((s) => s.roomId === selectedRoom.id) ?? null;
  }, [activeStaySessions, selectedRoom]);

  const handleOpenCheckIn = () => {
    setCheckInGuestName(selectedRoom?.guestName ?? "");
    setCheckInDate(todayIso());
    setCheckOutDate(addDaysIso(2));
    setCheckInError("");
    setCheckInOpen(true);
  };

  const handleCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || checkInBusy) return;
    const dateCheck = validateCheckInDates(checkInDate, checkOutDate);
    if (!dateCheck.valid) {
      setCheckInError(t("checkin.invalidDates"));
      return;
    }
    if (!checkInGuestName.trim()) return;

    setCheckInError("");
    setCheckInBusy(true);
    try {
      const result = await checkinRoom(
        selectedRoom.id,
        checkInGuestName.trim(),
        checkInDate,
        checkOutDate
      );
      setCheckInOpen(false);
      setWelcomeSlip({
        result,
        guestName: checkInGuestName.trim(),
        checkOutDate,
      });
    } catch (err) {
      setCheckInError(
        err instanceof Error ? err.message : t("staff.saveError")
      );
    } finally {
      setCheckInBusy(false);
    }
  };

  const handleCheckOutConfirm = async () => {
    if (!selectedRoom || checkOutBusy) return;
    setCheckOutBusy(true);
    try {
      await checkoutRoom(selectedRoom.id);
      setCheckOutConfirmOpen(false);
    } catch (err) {
      setCheckInError(
        err instanceof Error ? err.message : t("staff.saveError")
      );
    } finally {
      setCheckOutBusy(false);
    }
  };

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
    if (typeof window === "undefined") return `${routePrefix}/room/${roomNumber}`;
    return `${window.location.origin}${routePrefix}/room/${roomNumber}`;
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

            {/* Room Stay Session Controls (Supabase) OR Legacy Local PIN Control */}
            {!isHousekeeping && (
              <>
                {isSupabaseMode ? (
                  canManageStaySessions && (
                    <div className="mt-4 space-y-2.5 rounded-[14px] bg-[var(--bg-muted)] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="block text-xs font-bold text-[var(--text-primary)]">
                            {activeSessionForSelected
                              ? `${isAr ? "إقامة نشطة:" : "Active Stay:"} ${activeSessionForSelected.guestName}`
                              : isAr
                              ? "لا توجد جلسة إقامة نشطة"
                              : "No Active Stay Session"}
                          </span>
                          {activeSessionForSelected && (
                            <span className="font-mono text-[10px] text-[var(--text-muted)]">
                              {activeSessionForSelected.checkInDate} →{" "}
                              {activeSessionForSelected.checkOutDate}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleOpenCheckIn}
                          className="btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-[11px] px-3 py-2 text-xs font-bold"
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          <span>{t("checkin.button")}</span>
                        </button>
                        {activeSessionForSelected && (
                          <button
                            type="button"
                            onClick={() => setCheckOutConfirmOpen(true)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[11px] bg-red-600/15 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-600/25 dark:text-red-400"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>{t("checkout.button")}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )
                ) : (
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
                )}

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
                    to={`${routePrefix}/room/${selectedRoom.roomNumber}`}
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

      {/* Check-In Modal (Supabase Mode) */}
      {checkInOpen && selectedRoom && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="surface-elevated squircle-lg w-full max-w-md p-5">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {t("checkin.title")} — #{selectedRoom.roomNumber}
              </h3>
              <button
                type="button"
                onClick={() => setCheckInOpen(false)}
                className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCheckInSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
                  {t("checkin.guestName")}
                </label>
                <input
                  type="text"
                  required
                  value={checkInGuestName}
                  onChange={(e) => setCheckInGuestName(e.target.value)}
                  className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
                    {t("checkin.checkInDate")}
                  </label>
                  <input
                    type="date"
                    required
                    value={checkInDate}
                    onChange={(e) => {
                      setCheckInDate(e.target.value);
                      setCheckInError("");
                    }}
                    className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
                    {t("checkin.checkOutDate")}
                  </label>
                  <input
                    type="date"
                    required
                    value={checkOutDate}
                    min={checkInDate}
                    onChange={(e) => {
                      setCheckOutDate(e.target.value);
                      setCheckInError("");
                    }}
                    className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
                  />
                </div>
              </div>

              {checkInError && (
                <p className="rounded-[10px] bg-red-500/12 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                  {checkInError}
                </p>
              )}

              <button
                type="submit"
                disabled={checkInBusy || !checkInGuestName.trim()}
                className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] py-3 text-sm font-bold disabled:opacity-50"
              >
                {checkInBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {checkInBusy ? t("checkin.submitting") : t("checkin.button")}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Check-Out Confirmation Modal */}
      {checkOutConfirmOpen && selectedRoom && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="surface-elevated squircle-lg w-full max-w-md space-y-4 p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-red-500/15 text-red-500">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t("checkout.confirmTitle")} — #{selectedRoom.roomNumber}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {t("checkout.confirmDesc")}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCheckOutConfirmOpen(false)}
                className="flex-1 rounded-[12px] border border-[var(--border-strong)] py-2.5 text-xs font-semibold"
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                disabled={checkOutBusy}
                onClick={() => void handleCheckOutConfirm()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-[12px] bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {checkOutBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {checkOutBusy ? t("checkout.submitting") : t("checkout.button")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* One-Time Welcome Slip Modal (Plaintext 6-digit PIN + Signed QR) */}
      {welcomeSlip && (() => {
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const slipUrl = buildWelcomeSlipUrl(
          origin,
          welcomeSlip.result.room_number,
          welcomeSlip.result.stay_token
        );
        return (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
            <div className="qr-print-card surface-elevated squircle-lg max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto p-6 text-center">
              <div className="print-hidden flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t("checkin.welcomeTitle")}
                </h3>
                <button
                  type="button"
                  onClick={() => setWelcomeSlip(null)}
                  className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="rounded-[18px] border border-[#C6A45C]/50 bg-[#FAF8F3] p-5 text-[#141416]">
                <span className="font-editorial text-lg font-bold tracking-widest text-[#A67C2E]">
                  {state.settings.logoText}
                </span>
                <p className="mt-0.5 text-xs font-bold">{loc(state.settings.hotelName)}</p>
                <div className="mx-auto my-2.5 h-px w-14 bg-[#C6A45C]" />
                <p className="text-sm font-bold">
                  {t("common.room")} #{welcomeSlip.result.room_number}
                </p>
                <p className="text-xs text-[#52525B]">
                  {welcomeSlip.guestName} • {welcomeSlip.checkOutDate}
                </p>

                <div className="mt-3 rounded-[14px] bg-black/5 px-4 py-2.5">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#52525B]">
                    {t("checkin.pinLabel")}
                  </span>
                  <span className="font-mono text-3xl font-extrabold tracking-[0.25em]" dir="ltr">
                    {welcomeSlip.result.pin}
                  </span>
                </div>

                <div className="mt-4 flex justify-center">
                  <QrCodeCanvas value={slipUrl} size={172} />
                </div>

                <p className="mt-2 font-mono text-[10px] text-[#52525B] break-all" dir="ltr">
                  {slipUrl}
                </p>
              </div>

              <div className="print-hidden rounded-[12px] border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
                {t("checkin.oneTimeNotice")}
              </div>

              <div className="print-hidden grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyToClipboard(welcomeSlip.result.pin);
                    if (ok) {
                      setCopiedSlipPin(true);
                      window.setTimeout(() => setCopiedSlipPin(false), 1800);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-[11px] border border-[var(--border-strong)] py-2 text-[11px] font-semibold"
                >
                  {copiedSlipPin ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedSlipPin ? t("common.copied") : t("checkin.copyPin")}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyToClipboard(slipUrl);
                    if (ok) {
                      setCopiedSlipLink(true);
                      window.setTimeout(() => setCopiedSlipLink(false), 1800);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-[11px] border border-[var(--border-strong)] py-2 text-[11px] font-semibold"
                >
                  {copiedSlipLink ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedSlipLink ? t("common.copied") : t("checkin.copyLink")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary inline-flex items-center justify-center gap-1 rounded-[11px] py-2 text-[11px] font-bold"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{t("checkin.printSlip")}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
