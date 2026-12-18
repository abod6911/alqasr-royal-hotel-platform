import React, { createContext, useContext } from "react";
import { useHotelStore } from "./HotelStoreContext";
import type { FeatureFlagKey, FeatureFlags } from "../types/hotel";

interface FeatureFlagsContextValue {
  flags: FeatureFlags;
  isEnabled: (key: FeatureFlagKey) => boolean;
  setFlag: (key: FeatureFlagKey, value: boolean) => void;
  toggleFlag: (key: FeatureFlagKey) => void;
}

const FeatureFlagsContext = createContext<FeatureFlagsContextValue | null>(null);

export function FeatureFlagsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { state, setFeatureFlag } = useHotelStore();
  const flags = state.featureFlags;

  const isEnabled = (key: FeatureFlagKey) => Boolean(flags[key]);
  const toggleFlag = (key: FeatureFlagKey) => setFeatureFlag(key, !flags[key]);

  return (
    <FeatureFlagsContext.Provider
      value={{ flags, isEnabled, setFlag: setFeatureFlag, toggleFlag }}
    >
      {children}
    </FeatureFlagsContext.Provider>
  );
}

export function useFeatureFlags(): FeatureFlagsContextValue {
  const ctx = useContext(FeatureFlagsContext);
  if (!ctx) {
    throw new Error("useFeatureFlags must be used inside FeatureFlagsProvider");
  }
  return ctx;
}
