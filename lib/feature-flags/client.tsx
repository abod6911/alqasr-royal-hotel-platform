"use client";

import React, { createContext, useContext } from "react";
import {
  DEFAULT_FEATURE_FLAGS,
  type FeatureFlagKey,
  type FeatureFlagMap,
} from "./constants";

const FeatureFlagsContext = createContext<FeatureFlagMap>(DEFAULT_FEATURE_FLAGS);

export function FeatureFlagsProvider({
  flags,
  children,
}: {
  flags: FeatureFlagMap;
  children: React.ReactNode;
}) {
  return (
    <FeatureFlagsContext.Provider value={flags}>
      {children}
    </FeatureFlagsContext.Provider>
  );
}

export function useFeatureFlags(): FeatureFlagMap {
  return useContext(FeatureFlagsContext);
}

export function useFeatureFlag(key: FeatureFlagKey): boolean {
  const flags = useFeatureFlags();
  return flags[key];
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
