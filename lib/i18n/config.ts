import { cookies } from "next/headers";

export const SUPPORTED_LOCALES = ["ar", "en"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "ar";
export const LOCALE_COOKIE_NAME = "hotel_locale";

export function isValidLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en";
}

export function getDirection(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

export async function getLocaleFromCookies(): Promise<Locale> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
    if (isValidLocale(raw)) {
      return raw;
    }
  } catch {
    // Fallback if called outside request context
  }
  return DEFAULT_LOCALE;
}
