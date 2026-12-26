/**
 * Guest Stay Session Token Storage
 *
 * Isolates verified QR/PIN stay tokens in `sessionStorage` strictly scoped by
 * `(hotelSlug, roomNumber)`. Never exposes tokens in `localStorage` or leaves
 * `?token=` / `?t=` sitting in the browser URL bar.
 */

const TOKEN_STORAGE_PREFIX = "smart_hotel_stay_token";

export interface MinimalStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface UrlTokenExtractionResult {
  token: string | null;
  cleanedUrl: string | null;
}

function getDefaultSessionStorage(): MinimalStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function normalizeHotelSlug(hotelSlug: string): string {
  return hotelSlug.trim().toLowerCase();
}

export function normalizeRoomKey(roomNumber: string): string {
  return roomNumber.trim().toLowerCase();
}

export function buildStayTokenStorageKey(
  hotelSlug: string,
  roomNumber: string
): string {
  return `${TOKEN_STORAGE_PREFIX}:${normalizeHotelSlug(hotelSlug)}:${normalizeRoomKey(
    roomNumber
  )}`;
}

export function getStoredStayToken(
  hotelSlug: string,
  roomNumber: string,
  storage: MinimalStorage | null = getDefaultSessionStorage()
): string | null {
  if (!storage) return null;
  try {
    const key = buildStayTokenStorageKey(hotelSlug, roomNumber);
    const value = storage.getItem(key)?.trim() ?? "";
    return value.length >= 16 ? value : null;
  } catch {
    return null;
  }
}

export function setStoredStayToken(
  hotelSlug: string,
  roomNumber: string,
  stayToken: string,
  storage: MinimalStorage | null = getDefaultSessionStorage()
): void {
  if (!storage) return;
  const trimmed = stayToken.trim();
  if (trimmed.length < 16) return;
  try {
    storage.setItem(buildStayTokenStorageKey(hotelSlug, roomNumber), trimmed);
  } catch {
    // Ignore storage quota errors (private browsing)
  }
}

export function clearStoredStayToken(
  hotelSlug: string,
  roomNumber: string,
  storage: MinimalStorage | null = getDefaultSessionStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(buildStayTokenStorageKey(hotelSlug, roomNumber));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Pure URL parser: extracts `?token=` or `?t=` from a URL/search string and
 * returns the cleaned relative URL (pathname + remaining query + hash) so the
 * caller can strip the credential from the address bar via `replaceState`.
 */
export function parseAndStripStayTokenFromHref(
  href: string
): UrlTokenExtractionResult {
  try {
    const url = new URL(href, "https://local.invalid");
    const tokenParam =
      url.searchParams.get("token")?.trim() ||
      url.searchParams.get("t")?.trim() ||
      "";

    const hadTokenParam =
      url.searchParams.has("token") || url.searchParams.has("t");

    if (!hadTokenParam) {
      return { token: null, cleanedUrl: null };
    }

    url.searchParams.delete("token");
    url.searchParams.delete("t");

    const remainingSearch = url.searchParams.toString();
    const cleanedUrl = `${url.pathname}${remainingSearch ? `?${remainingSearch}` : ""}${url.hash}`;

    return {
      token: tokenParam.length >= 16 ? tokenParam : null,
      cleanedUrl,
    };
  } catch {
    return { token: null, cleanedUrl: null };
  }
}

/**
 * Reads `?token=` or `?t=` from `window.location.href`, persists valid tokens
 * into `sessionStorage` scoped to `(hotelSlug, roomNumber)`, and immediately
 * strips the parameter from the address bar via `window.history.replaceState`.
 */
export function extractAndStripStayTokenFromUrl(
  hotelSlug: string,
  roomNumber: string
): string | null {
  if (typeof window === "undefined") return null;

  const { token, cleanedUrl } = parseAndStripStayTokenFromHref(
    window.location.href
  );

  if (cleanedUrl !== null) {
    try {
      window.history.replaceState(window.history.state, "", cleanedUrl);
    } catch {
      // Ignore history restrictions
    }
  }

  if (token) {
    setStoredStayToken(hotelSlug, roomNumber, token);
  }

  return token;
}

/**
 * Generates a collision-resistant idempotency key for guest requests and
 * direct bookings so double-taps or flaky Wi-Fi retries never duplicate rows.
 */
export function generateIdempotencyKey(prefix = "req"): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "") || "req";
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `${safePrefix}-${globalThis.crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 12);
  return `${safePrefix}-${Date.now().toString(36)}-${randomPart}`;
}
