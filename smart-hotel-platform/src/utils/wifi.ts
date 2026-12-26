/**
 * Wi-Fi QR & Clipboard Utilities
 * - Escapes special characters per the official ZXing Wi-Fi QR specification
 * - Provides safe clipboard copying with execCommand fallback for HTTP / older browsers
 */

export function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function buildWifiQrPayload(ssid: string, password: string): string {
  const safeSsid = escapeWifiField(ssid);
  if (!password) {
    return `WIFI:T:nopass;S:${safeSsid};;`;
  }
  const safePass = escapeWifiField(password);
  return `WIFI:T:WPA;S:${safeSsid};P:${safePass};;`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;

  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function" &&
    window.isSecureContext
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const succeeded = document.execCommand("copy");
    document.body.removeChild(textarea);
    return succeeded;
  } catch {
    return false;
  }
}
