import type { ButtonRadiusStyle } from "@/lib/public/types";

export function computeContrastForeground(hexColor: string): string {
  const clean = hexColor.replace("#", "");
  if (clean.length !== 6) return "#FAF8F5";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#121212" : "#FAF8F5";
}

export function resolveButtonRadiusCss(style?: ButtonRadiusStyle): string {
  if (style === "soft") return "0.875rem";
  if (style === "sharp") return "0.375rem";
  return "9999px";
}
