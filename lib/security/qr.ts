import QRCode from "qrcode";

/**
 * Escapes special characters (`\`, `;`, `,`, `"`, `:`) in Wi-Fi QR fields per ZXing specification.
 */
export function escapeWifiQrValue(value: string): string {
  return value.replace(/([\\;,":])/g, "\\$1");
}

/**
 * Builds a standard WPA/WPA2 Wi-Fi QR payload (`WIFI:T:WPA;S:<ssid>;P:<password>;;`).
 */
export function buildWifiQrString(ssid: string, password: string): string {
  return `WIFI:T:WPA;S:${escapeWifiQrValue(ssid)};P:${escapeWifiQrValue(password)};;`;
}

/**
 * Generates a PNG Data URL QR code styled in Deep Obsidian on Pure White.
 */
export async function generateQrDataUrl(content: string): Promise<string> {
  return QRCode.toDataURL(content, {
    width: 280,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: "#121212",
      light: "#FFFFFF",
    },
  });
}
