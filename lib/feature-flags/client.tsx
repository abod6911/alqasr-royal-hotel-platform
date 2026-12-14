"use client";

import React from "react";
import { useLiveSiteConfig } from "@/lib/live-config/client";
import type { FeatureFlagKey, FeatureFlagMap } from "./constants";

export function FeatureFlagsProvider({
  children,
}: {
  flags?: FeatureFlagMap;
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

export function useFeatureFlags(): FeatureFlagMap {
  return useLiveSiteConfig().flags;
}

export function useFeatureFlag(key: FeatureFlagKey): boolean {
  return useLiveSiteConfig().flags[key];
}

export function FeatureGate({
  flag,
  fallback = null,
  children,
}: {
  flag: FeatureFlagKey;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const enabled = useFeatureFlag(flag);
  if (!enabled) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
