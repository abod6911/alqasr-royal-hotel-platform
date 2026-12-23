import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { isValidHexColor } from "../services/securityService";
import { useHotelStore } from "./HotelStoreContext";

export type ThemeMode = "light" | "dark";

const USER_THEME_KEY = "smart_hotel_user_theme_v1";

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function hexLuminance(hex: string): number {
  const clean = hex.trim().replace(/^#/, "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function readStoredMode(): ThemeMode | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(USER_THEME_KEY);
    return val === "dark" || val === "light" ? val : null;
  } catch {
    return null;
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { state } = useHotelStore();
  const [userOverride, setUserOverride] = useState<ThemeMode | null>(() => readStoredMode());

  const mode: ThemeMode =
    userOverride ??
    (state.settings.themePreset === "royal-black-gold" ? "dark" : "light");
  const isDark = mode === "dark";

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.dataset.theme = isDark ? "royal-black-gold" : "clean-white-charcoal";
    root.classList.toggle("dark", isDark);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", isDark ? "#09090B" : "#F7F7F5");
    }

    const customAccent = state.settings.accentColor;
    if (customAccent && isValidHexColor(customAccent)) {
      // Prevent dark custom brand colors from disappearing on dark mode surfaces
      if (isDark && hexLuminance(customAccent) < 0.25) {
        root.style.removeProperty("--accent-primary");
        root.style.removeProperty("--accent-primary-ink");
      } else {
        root.style.setProperty("--accent-primary", customAccent);
        root.style.setProperty(
          "--accent-primary-ink",
          hexLuminance(customAccent) > 0.45 ? "#0A0A0C" : "#FFFFFF"
        );
      }
    } else {
      root.style.removeProperty("--accent-primary");
      root.style.removeProperty("--accent-primary-ink");
    }
  }, [isDark, state.settings.accentColor]);

  const setMode = useCallback((next: ThemeMode) => {
    setUserOverride(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(USER_THEME_KEY, next);
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setMode(isDark ? "light" : "dark");
  }, [isDark, setMode]);

  return (
    <ThemeContext.Provider value={{ mode, isDark, setMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}
