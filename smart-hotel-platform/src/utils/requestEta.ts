/**
 * Deterministic Stage-Aware Request ETA Engine (Phase 2C)
 *
 * Pure, DOM-free, Vite-free module so Node's native test runner can unit test
 * every stage transition, override, and overdue clamping branch directly.
 */

import type { GuestRequest, LanguageCode, RequestStatus } from "../types/hotel";

export const DEFAULT_ETA_MINUTES = {
  kitchenDining: 22,
  buffetTable: 8,
  roomServiceDirect: 12,
  housekeeping: 15,
  maintenance: 20,
  conciergeUpsell: 10,
  readyForPickup: 5,
  onTheWay: 3,
} as const;

export type NormalizedRequestStatus = RequestStatus;

export interface ComputedRequestEta {
  normalizedStatus: NormalizedRequestStatus;
  isTerminal: boolean;
  isDelayed: boolean;
  estimatedMinutes: number;
  remainingSeconds: number;
  remainingMinutesCeil: number;
  formattedCountdown: string;
  targetTimestampMs: number;
  progressPercent: number;
}

function isBuffetTableBooking(req: Pick<GuestRequest, "title">): boolean {
  return (req.title?.en ?? "").toLowerCase().includes("buffet table");
}

function parseIsoMs(iso: string | undefined, fallbackMs: number): number {
  if (!iso) return fallbackMs;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : fallbackMs;
}

/**
 * Normalizes potential external aliases ("pending" -> "received", "cancelled" -> "declined")
 * into canonical RequestStatus values.
 */
export function normalizeRequestStatus(raw: string): NormalizedRequestStatus {
  const lower = raw.trim().toLowerCase();
  if (lower === "pending") return "received";
  if (lower === "cancelled" || lower === "canceled") return "declined";
  if (
    lower === "received" ||
    lower === "in_progress" ||
    lower === "ready_for_delivery" ||
    lower === "on_the_way" ||
    lower === "completed" ||
    lower === "approved" ||
    lower === "declined"
  ) {
    return lower;
  }
  return "received";
}

export function getDefaultEstimatedMinutes(
  req: Pick<GuestRequest, "kind" | "department" | "title" | "estimatedMinutes">
): number {
  if (
    typeof req.estimatedMinutes === "number" &&
    Number.isFinite(req.estimatedMinutes) &&
    req.estimatedMinutes > 0
  ) {
    return Math.min(180, Math.max(1, Math.round(req.estimatedMinutes)));
  }

  if (isBuffetTableBooking(req)) {
    return DEFAULT_ETA_MINUTES.buffetTable;
  }
  if (req.department === "kitchen" && req.kind === "room_service") {
    return DEFAULT_ETA_MINUTES.kitchenDining;
  }
  if (req.department === "room_service") {
    return DEFAULT_ETA_MINUTES.roomServiceDirect;
  }
  if (req.department === "housekeeping") {
    return DEFAULT_ETA_MINUTES.housekeeping;
  }
  if (req.department === "maintenance") {
    return DEFAULT_ETA_MINUTES.maintenance;
  }
  return DEFAULT_ETA_MINUTES.conciergeUpsell;
}

export function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatClockEta(targetMs: number, lang: LanguageCode): string {
  const locale =
    lang === "ar"
      ? "ar-SA"
      : lang === "fr"
      ? "fr-FR"
      : lang === "tr"
      ? "tr-TR"
      : "en-US";
  return new Date(targetMs).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function computeRequestEta(
  req: Pick<
    GuestRequest,
    | "kind"
    | "department"
    | "status"
    | "title"
    | "createdAt"
    | "updatedAt"
    | "acceptedAt"
    | "completedAt"
    | "estimatedMinutes"
  >,
  nowMs: number = Date.now()
): ComputedRequestEta {
  const normalizedStatus = normalizeRequestStatus(req.status);
  const estimatedMinutes = getDefaultEstimatedMinutes(req);
  const createdMs = parseIsoMs(req.createdAt, nowMs);
  const updatedMs = parseIsoMs(req.updatedAt, createdMs);
  const acceptedMs = parseIsoMs(req.acceptedAt, updatedMs);

  if (
    normalizedStatus === "completed" ||
    normalizedStatus === "approved" ||
    normalizedStatus === "declined"
  ) {
    const completedMs = parseIsoMs(req.completedAt, updatedMs);
    return {
      normalizedStatus,
      isTerminal: true,
      isDelayed: false,
      estimatedMinutes,
      remainingSeconds: 0,
      remainingMinutesCeil: 0,
      formattedCountdown: "00:00",
      targetTimestampMs: completedMs,
      progressPercent: normalizedStatus === "declined" ? 0 : 100,
    };
  }

  let stageStartMs = createdMs;
  let stageDurationMs = estimatedMinutes * 60_000;

  if (normalizedStatus === "in_progress") {
    stageStartMs = acceptedMs;
    const explicitOverride =
      typeof req.estimatedMinutes === "number" && req.estimatedMinutes > 0;
    const prepMinutes = explicitOverride
      ? estimatedMinutes
      : Math.max(3, Math.round(estimatedMinutes * 0.85));
    stageDurationMs = prepMinutes * 60_000;
  } else if (normalizedStatus === "ready_for_delivery") {
    stageStartMs = parseIsoMs(req.updatedAt ?? req.acceptedAt, createdMs);
    stageDurationMs = DEFAULT_ETA_MINUTES.readyForPickup * 60_000;
  } else if (normalizedStatus === "on_the_way") {
    stageStartMs = parseIsoMs(req.updatedAt ?? req.acceptedAt, createdMs);
    stageDurationMs = DEFAULT_ETA_MINUTES.onTheWay * 60_000;
  }

  const targetTimestampMs = stageStartMs + stageDurationMs;
  const rawRemainingMs = targetTimestampMs - nowMs;
  const isDelayed = rawRemainingMs <= 0;
  const remainingSeconds = isDelayed ? 0 : Math.ceil(rawRemainingMs / 1000);
  const remainingMinutesCeil = isDelayed ? 0 : Math.ceil(remainingSeconds / 60);
  const elapsedMs = Math.max(0, nowMs - stageStartMs);
  const progressPercent = Math.min(
    100,
    Math.max(4, Math.round((elapsedMs / Math.max(1, stageDurationMs)) * 100))
  );

  return {
    normalizedStatus,
    isTerminal: false,
    isDelayed,
    estimatedMinutes,
    remainingSeconds,
    remainingMinutesCeil,
    formattedCountdown: formatMmSs(remainingSeconds),
    targetTimestampMs,
    progressPercent,
  };
}
