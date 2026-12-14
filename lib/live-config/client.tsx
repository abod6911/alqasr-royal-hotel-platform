"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_FEATURE_FLAGS,
  type FeatureFlagKey,
  type FeatureFlagMap,
} from "@/lib/feature-flags/constants";
import {
  DEFAULT_PUBLIC_HOTEL,
  type PublicHotelSettings,
} from "@/lib/public/types";
import { computeContrastForeground, resolveButtonRadiusCss } from "./theme";

const CHANNEL_NAME = "alqasr_live_config_v1";
const STORAGE_KEY = "alqasr_live_config_ping_v1";

function applyThemeCssVariables(hotel: PublicHotelSettings) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const primary = hotel.primaryColor || "#121212";
  const accent = hotel.accentColor || "#C5A059";
  const fg = computeContrastForeground(primary);
  const radius = resolveButtonRadiusCss(hotel.customization?.buttonRadius);
  const anim = hotel.customization?.animationStyle ?? "expressive";
  root.style.setProperty("--brand-primary", primary);
  root.style.setProperty("--brand-accent", accent);
  root.style.setProperty("--brand-primary-fg", fg);
  root.style.setProperty("--brand-radius", radius);
  root.setAttribute("data-anim", anim);
}

interface LiveSiteConfigContextValue {
  hotel: PublicHotelSettings;
  flags: FeatureFlagMap;
  publishLiveUpdate: (update: {
    hotel?: Partial<PublicHotelSettings>;
    flags?: Partial<FeatureFlagMap>;
  }) => void;
}

const LiveSiteConfigContext = createContext<LiveSiteConfigContextValue>({
  hotel: DEFAULT_PUBLIC_HOTEL,
  flags: DEFAULT_FEATURE_FLAGS,
  publishLiveUpdate: () => undefined,
});

function buildSignature(hotel: PublicHotelSettings, flags: FeatureFlagMap): string {
  return JSON.stringify({
    nameAr: hotel.nameAr,
    nameEn: hotel.nameEn,
    taglineAr: hotel.taglineAr,
    taglineEn: hotel.taglineEn,
    logoUrl: hotel.logoUrl,
    currency: hotel.currency,
    primaryColor: hotel.primaryColor,
    accentColor: hotel.accentColor,
    contactPhone: hotel.contactPhone,
    contactEmail: hotel.contactEmail,
    whatsappNumber: hotel.whatsappNumber,
    checkInTime: hotel.checkInTime,
    checkOutTime: hotel.checkOutTime,
    cityAr: hotel.cityAr,
    cityEn: hotel.cityEn,
    addressAr: hotel.addressAr,
    addressEn: hotel.addressEn,
    customization: hotel.customization,
    flags,
  });
}

export function LiveSiteConfigProvider({
  initialHotel,
  initialFlags,
  children,
}: {
  initialHotel: PublicHotelSettings;
  initialFlags: FeatureFlagMap;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [hotel, setHotel] = useState<PublicHotelSettings>(initialHotel);
  const [flags, setFlags] = useState<FeatureFlagMap>(initialFlags);

  const signatureRef = useRef(buildSignature(initialHotel, initialFlags));

  useEffect(() => {
    setHotel(initialHotel);
    setFlags(initialFlags);
    signatureRef.current = buildSignature(initialHotel, initialFlags);
    applyThemeCssVariables(initialHotel);
  }, [initialHotel, initialFlags]);

  const syncFromRemote = useCallback(
    async (refreshRouter = false) => {
      try {
        const res = await fetch("/api/public/live-config", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          hotel?: PublicHotelSettings;
          flags?: FeatureFlagMap;
        };
        if (!data.ok || !data.hotel || !data.flags) return;

        const nextSig = buildSignature(data.hotel, data.flags);
        if (nextSig !== signatureRef.current) {
          signatureRef.current = nextSig;
          setHotel(data.hotel);
          setFlags(data.flags);
          applyThemeCssVariables(data.hotel);
          if (refreshRouter) {
            router.refresh();
          }
        }
      } catch {
        // Silent background check
      }
    },
    [router]
  );

  const publishLiveUpdate = useCallback(
    (update: {
      hotel?: Partial<PublicHotelSettings>;
      flags?: Partial<FeatureFlagMap>;
    }) => {
      let nextHotel = hotel;
      let nextFlags = flags;
      if (update.hotel) {
        nextHotel = { ...hotel, ...update.hotel };
        setHotel(nextHotel);
        applyThemeCssVariables(nextHotel);
      }
      if (update.flags) {
        nextFlags = { ...flags, ...update.flags };
        setFlags(nextFlags);
      }
      signatureRef.current = buildSignature(nextHotel, nextFlags);

      try {
        if (typeof BroadcastChannel !== "undefined") {
          const ch = new BroadcastChannel(CHANNEL_NAME);
          ch.postMessage({ hotel: nextHotel, flags: nextFlags, ts: Date.now() });
          ch.close();
        }
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ hotel: nextHotel, flags: nextFlags, ts: Date.now() })
          );
        }
      } catch {
        // Ignore storage restrictions
      }
    },
    [hotel, flags]
  );

  useEffect(() => {
    applyThemeCssVariables(hotel);
  }, [hotel]);

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        const payload = event.data as {
          hotel?: PublicHotelSettings;
          flags?: FeatureFlagMap;
        } | null;
        if (payload?.hotel && payload?.flags) {
          signatureRef.current = buildSignature(payload.hotel, payload.flags);
          setHotel(payload.hotel);
          setFlags(payload.flags);
          applyThemeCssVariables(payload.hotel);
          router.refresh();
        } else {
          void syncFromRemote(true);
        }
      };
    }

    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const payload = JSON.parse(e.newValue) as {
          hotel?: PublicHotelSettings;
          flags?: FeatureFlagMap;
        };
        if (payload?.hotel && payload?.flags) {
          signatureRef.current = buildSignature(payload.hotel, payload.flags);
          setHotel(payload.hotel);
          setFlags(payload.flags);
          applyThemeCssVariables(payload.hotel);
          router.refresh();
        }
      } catch {
        void syncFromRemote(true);
      }
    }

    function onVisible() {
      if (document.visibilityState === "visible") {
        void syncFromRemote(true);
      }
    }

    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);

    // Lightweight background sync while tab is visible so separate devices/sessions reflect updates cleanly
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void syncFromRemote(true);
      }
    }, 4000);

    return () => {
      channel?.close();
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [router, syncFromRemote]);

  const value = useMemo(
    () => ({ hotel, flags, publishLiveUpdate }),
    [hotel, flags, publishLiveUpdate]
  );

  return (
    <LiveSiteConfigContext.Provider value={value}>
      {children}
    </LiveSiteConfigContext.Provider>
  );
}

export function useLiveSiteConfig(): LiveSiteConfigContextValue {
  return useContext(LiveSiteConfigContext);
}

export function useLiveHotelSettings(): PublicHotelSettings {
  return useContext(LiveSiteConfigContext).hotel;
}

export function useLiveFeatureFlag(key: FeatureFlagKey): boolean {
  return useContext(LiveSiteConfigContext).flags[key];
}
