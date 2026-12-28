/**
 * Pure, DOM-free & React-free metadata engine for the Live Concierge Track.
 * Ensures 100% truthful sync between RequestStatus, the 4-stage stepper,
 * status captions, track journey percentage, and bespoke hospitality icons.
 */

import type {
  RequestDepartment,
  RequestKind,
  RequestStatus,
} from "../../../types/hotel";
import { normalizeRequestStatus } from "../../../utils/requestEta.ts";

export type HospitalityIconKind = "cloche" | "linens" | "bell";

export type TrackTone = "emerald" | "amber";

export const EASE_ARCHITECTURAL = [0.22, 1, 0.36, 1] as const;
export const EASE_STATELY = [0.19, 1, 0.22, 1] as const;

export const STANDARD_STEP_COUNT = 4;

export interface OrderTrackState {
  canonicalStatus: RequestStatus;
  /** Active node index (0..3), or -1 for declined. */
  activeStepIndex: number;
  /** Highest node index strictly passed (filled checkmark). */
  passedUpToIndex: number;
  /** Dynamic label key for step index 2 (distinguishes ready_for_delivery vs on_the_way). */
  step2LabelKey: "tracker.ready_step" | "tracker.on_the_way";
  tone: TrackTone;
  stageHintKey:
    | "eta.waitingAccept"
    | "eta.preparing"
    | "eta.readyForPickup"
    | "eta.onTheWaySoon"
    | "tracker.allStagesDone"
    | "eta.declined";
  pillLabelKey:
    | "tracker.received"
    | "tracker.in_progress"
    | "tracker.ready_for_delivery"
    | "tracker.on_the_way"
    | "tracker.completed"
    | "tracker.approved"
    | "tracker.declined";
  /** Monotonic journey fill across the Live Concierge Track (0..100). */
  journeyPercent: number;
  /** Fill progress for the 3 horizontal stepper connector segments (each 0..1). */
  segments: [number, number, number];
  isTerminal: boolean;
  isComplete: boolean;
}

/**
 * Maps an order's real department/kind to a refined 1.5px hospitality SVG icon.
 */
export function resolveHospitalityIconKind(
  department: RequestDepartment,
  kind: RequestKind
): HospitalityIconKind {
  if (
    department === "kitchen" ||
    department === "room_service" ||
    kind === "room_service"
  ) {
    return "cloche";
  }
  if (department === "housekeeping") {
    return "linens";
  }
  return "bell";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Truthful single source of truth linking backend RequestStatus to the
 * top pill, live caption, micro-scene, concierge track, and 4-step stepper.
 */
export function resolveOrderTrackState(
  status: RequestStatus,
  isCelebrating: boolean,
  etaProgressPercent: number,
  isDelayed: boolean
): OrderTrackState {
  const canonical = normalizeRequestStatus(status);
  const clampedEta = clamp(Number.isFinite(etaProgressPercent) ? etaProgressPercent : 0, 0, 100);
  const ratio = isDelayed ? 1 : clampedEta / 100;

  if (isCelebrating || canonical === "completed" || canonical === "approved") {
    const isApproved = !isCelebrating && canonical === "approved";
    return {
      canonicalStatus: isCelebrating ? "completed" : canonical,
      activeStepIndex: 3,
      passedUpToIndex: 3,
      step2LabelKey: "tracker.on_the_way",
      tone: "emerald",
      stageHintKey: "tracker.allStagesDone",
      pillLabelKey: isApproved ? "tracker.approved" : "tracker.completed",
      journeyPercent: 100,
      segments: [1, 1, 1],
      isTerminal: true,
      isComplete: true,
    };
  }

  if (canonical === "declined") {
    return {
      canonicalStatus: "declined",
      activeStepIndex: -1,
      passedUpToIndex: -1,
      step2LabelKey: "tracker.on_the_way",
      tone: "emerald",
      stageHintKey: "eta.declined",
      pillLabelKey: "tracker.declined",
      journeyPercent: 0,
      segments: [0, 0, 0],
      isTerminal: true,
      isComplete: false,
    };
  }

  if (canonical === "on_the_way") {
    return {
      canonicalStatus: "on_the_way",
      activeStepIndex: 2,
      passedUpToIndex: 1,
      step2LabelKey: "tracker.on_the_way",
      tone: "emerald",
      stageHintKey: "eta.onTheWaySoon",
      pillLabelKey: "tracker.on_the_way",
      journeyPercent: Math.round(76 + ratio * 19), // 76% -> 95%
      segments: [1, 1, 0],
      isTerminal: false,
      isComplete: false,
    };
  }

  if (canonical === "ready_for_delivery") {
    return {
      canonicalStatus: "ready_for_delivery",
      activeStepIndex: 2,
      passedUpToIndex: 1,
      step2LabelKey: "tracker.ready_step",
      tone: "amber",
      stageHintKey: "eta.readyForPickup",
      pillLabelKey: "tracker.ready_for_delivery",
      journeyPercent: Math.round(60 + ratio * 12), // 60% -> 72%
      segments: [1, 1, 0],
      isTerminal: false,
      isComplete: false,
    };
  }

  if (canonical === "in_progress") {
    return {
      canonicalStatus: "in_progress",
      activeStepIndex: 1,
      passedUpToIndex: 0,
      step2LabelKey: "tracker.on_the_way",
      tone: "emerald",
      stageHintKey: "eta.preparing",
      pillLabelKey: "tracker.in_progress",
      journeyPercent: Math.round(28 + ratio * 28), // 28% -> 56%
      segments: [1, 0, 0],
      isTerminal: false,
      isComplete: false,
    };
  }

  return {
    canonicalStatus: "received",
    activeStepIndex: 0,
    passedUpToIndex: -1,
    step2LabelKey: "tracker.on_the_way",
    tone: "emerald",
    stageHintKey: "eta.waitingAccept",
    pillLabelKey: "tracker.received",
    journeyPercent: Math.round(10 + ratio * 14), // 10% -> 24%
    segments: [0, 0, 0],
    isTerminal: false,
    isComplete: false,
  };
}
