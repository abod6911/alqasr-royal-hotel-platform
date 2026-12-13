import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  AUDIT_ACTIONS,
  FeatureDisabledError,
  ForbiddenError,
  MaintenanceModeError,
  ValidationError,
  writeAuditLog,
  type AuthenticatedStaffUser,
} from "@/lib/security";
import {
  CORE_FEATURE_FLAG_KEYS,
  DEFAULT_FEATURE_FLAGS,
  isKnownFeatureFlagKey,
  type FeatureFlagKey,
  type FeatureFlagMap,
} from "./constants";

const CACHE_TTL_MS = 5_000;

interface FlagCacheState {
  flags: FeatureFlagMap;
  expiresAt: number;
}

let flagCache: FlagCacheState | null = null;

export function invalidateFeatureFlagsCache(): void {
  flagCache = null;
}

/**
 * Fetches all 8 core feature flags with a short 5-second server-side TTL cache.
 * Falls back to defaults only when the database is unavailable or unmigrated at boot/build time.
 */
export async function getAllFeatureFlags(): Promise<FeatureFlagMap> {
  const now = Date.now();
  if (flagCache && flagCache.expiresAt > now) {
    return { ...flagCache.flags };
  }

  try {
    const rows = await prisma.featureFlag.findMany({
      select: { key: true, isEnabled: true },
    });

    const resolved: FeatureFlagMap = { ...DEFAULT_FEATURE_FLAGS };
    for (const row of rows) {
      if (isKnownFeatureFlagKey(row.key)) {
        resolved[row.key] = row.isEnabled;
      }
    }

    flagCache = {
      flags: resolved,
      expiresAt: now + CACHE_TTL_MS,
    };

    return { ...resolved };
  } catch (error) {
    console.warn(
      "[FeatureFlags] Database unavailable or unmigrated; falling back to safe defaults.",
      error instanceof Error ? error.message : String(error)
    );
    return { ...DEFAULT_FEATURE_FLAGS };
  }
}

export async function isFeatureEnabled(key: FeatureFlagKey): Promise<boolean> {
  const flags = await getAllFeatureFlags();
  return flags[key];
}

/**
 * Server guard that enforces a feature flag is enabled, throwing 403 FeatureDisabledError otherwise.
 */
export async function requireFeatureFlag(key: FeatureFlagKey): Promise<void> {
  const enabled = await isFeatureEnabled(key);
  if (!enabled) {
    throw new FeatureDisabledError(
      key,
      `Feature '${key}' is currently disabled by Platform Owner`
    );
  }
}

/**
 * Blocks public/staff operations when `maintenance_mode` is enabled,
 * while always allowing `PLATFORM_OWNER` to retain control.
 */
export async function assertNotInMaintenance(
  actorRole?: UserRole | null
): Promise<void> {
  if (actorRole === "PLATFORM_OWNER") {
    return;
  }
  const inMaintenance = await isFeatureEnabled("maintenance_mode");
  if (inMaintenance) {
    throw new MaintenanceModeError();
  }
}

export interface FeatureFlagRecord {
  key: FeatureFlagKey;
  isEnabled: boolean;
  descriptionAr: string | null;
  descriptionEn: string | null;
  updatedAt: Date;
  updatedById: string | null;
  updatedByName: string | null;
  updatedByEmail: string | null;
}

export async function listFeatureFlagRecords(): Promise<FeatureFlagRecord[]> {
  try {
    const rows = await prisma.featureFlag.findMany({
      orderBy: { key: "asc" },
      include: {
        updatedBy: {
          select: { fullName: true, email: true },
        },
      },
    });

    const byKey = new Map(rows.map((r) => [r.key, r]));
    return CORE_FEATURE_FLAG_KEYS.map((key) => {
      const found = byKey.get(key);
      return {
        key,
        isEnabled: found?.isEnabled ?? DEFAULT_FEATURE_FLAGS[key],
        descriptionAr: found?.descriptionAr ?? null,
        descriptionEn: found?.descriptionEn ?? null,
        updatedAt: found?.updatedAt ?? new Date(0),
        updatedById: found?.updatedById ?? null,
        updatedByName: found?.updatedBy?.fullName ?? null,
        updatedByEmail: found?.updatedBy?.email ?? null,
      };
    });
  } catch {
    return CORE_FEATURE_FLAG_KEYS.map((key) => ({
      key,
      isEnabled: DEFAULT_FEATURE_FLAGS[key],
      descriptionAr: null,
      descriptionEn: null,
      updatedAt: new Date(0),
      updatedById: null,
      updatedByName: null,
      updatedByEmail: null,
    }));
  }
}

/**
 * Toggles a feature flag. Strictly restricted to `PLATFORM_OWNER` and recorded in `audit_logs`.
 */
export async function setFeatureFlag(
  keyInput: string,
  isEnabled: boolean,
  actor: AuthenticatedStaffUser,
  context?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<FeatureFlagRecord> {
  if (actor.role !== "PLATFORM_OWNER") {
    throw new ForbiddenError("Only PLATFORM_OWNER may modify feature flags");
  }
  if (!isKnownFeatureFlagKey(keyInput)) {
    throw new ValidationError(`Unknown feature flag key: ${keyInput}`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.featureFlag.findUnique({
      where: { key: keyInput },
    });

    const record = await tx.featureFlag.upsert({
      where: { key: keyInput },
      create: {
        key: keyInput,
        isEnabled,
        updatedById: actor.id,
      },
      update: {
        isEnabled,
        updatedById: actor.id,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: actor.id,
      actorRole: actor.role,
      actionType: AUDIT_ACTIONS.FEATURE_FLAG_UPDATED,
      targetEntity: "feature_flags",
      targetId: record.key,
      metadata: {
        previousValue: existing?.isEnabled ?? DEFAULT_FEATURE_FLAGS[keyInput],
        newValue: isEnabled,
      },
      ipAddress: context?.ipAddress,
      userAgent: context?.userAgent,
    });

    return record;
  });

  invalidateFeatureFlagsCache();

  return {
    key: keyInput,
    isEnabled: updated.isEnabled,
    descriptionAr: updated.descriptionAr,
    descriptionEn: updated.descriptionEn,
    updatedAt: updated.updatedAt,
    updatedById: updated.updatedById,
    updatedByName: actor.fullName,
    updatedByEmail: actor.email,
  };
}
