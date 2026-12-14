export const HERO_BANNER_IMAGE =
  "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=2000&q=85";

export const ROOM_MEDIA_BY_SLUG: Record<string, string[]> = {
  "deluxe-king": [
    "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1400&q=85",
  ],
  "premier-twin": [
    "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1400&q=85",
  ],
  "executive-club": [
    "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1560448204-603b3fc33ddc?auto=format&fit=crop&w=1400&q=85",
  ],
  "diplomatic-suite": [
    "https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=85",
  ],
  "royal-family-suite": [
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1615874959474-d609969a20ed?auto=format&fit=crop&w=1400&q=85",
  ],
  "al-qasr-penthouse": [
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=85",
    "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1400&q=85",
  ],
};

const DEFAULT_FALLBACK_GALLERY = [
  "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1400&q=85",
];

export const ROOM_360_BY_SLUG: Record<string, string> = {
  "deluxe-king":
    "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=2400&q=85",
  "premier-twin":
    "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=2400&q=85",
  "executive-club":
    "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=2400&q=85",
  "diplomatic-suite":
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=2400&q=85",
  "royal-family-suite":
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2400&q=85",
  "al-qasr-penthouse":
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=2400&q=85",
};

const DEFAULT_360_PANORAMA =
  "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=2400&q=85";

/**
 * Resolves room gallery images cleanly: prefers real HTTPS URLs stored in DB,
 * filtering out tagged `#panorama360` entries, and falls back to curated photography.
 */
export function resolveRoomImages(slug: string, dbImages: unknown): string[] {
  const curated = ROOM_MEDIA_BY_SLUG[slug] ?? DEFAULT_FALLBACK_GALLERY;
  if (Array.isArray(dbImages)) {
    const validRemote = dbImages.filter(
      (item): item is string =>
        typeof item === "string" &&
        item.startsWith("https://") &&
        !item.includes("#panorama360")
    );
    if (validRemote.length > 0) {
      return validRemote;
    }
  }
  return curated;
}

/**
 * Resolves the 360° panoramic image URL for a room type.
 * Supports an explicit `#panorama360`-tagged URL inside `dbImages`, or falls back
 * to curated wide panoramic room views mapped by slug.
 */
export function resolveRoomPanoramaUrl(slug: string, dbImages: unknown): string {
  if (Array.isArray(dbImages)) {
    const explicit = dbImages.find(
      (item): item is string =>
        typeof item === "string" &&
        item.startsWith("https://") &&
        item.includes("#panorama360")
    );
    if (explicit) {
      return explicit.replace("#panorama360", "");
    }
  }
  return ROOM_360_BY_SLUG[slug] ?? DEFAULT_360_PANORAMA;
}
