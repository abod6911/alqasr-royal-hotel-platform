export type ButtonRadiusStyle = "pill" | "soft" | "sharp";
export type AnimationIntensity = "subtle" | "expressive" | "minimal";

export interface SiteCustomizationConfig {
  heroVideoEnabled: boolean;
  heroVideoUrl: string | null;
  heroImageUrl: string;
  heroEyebrowAr: string;
  heroEyebrowEn: string;
  heroCtaLabelAr: string;
  heroCtaLabelEn: string;
  featuredTitleAr: string;
  featuredTitleEn: string;
  highlight1TitleAr: string;
  highlight1TitleEn: string;
  highlight1BodyAr: string;
  highlight1BodyEn: string;
  highlight2TitleAr: string;
  highlight2TitleEn: string;
  highlight2BodyAr: string;
  highlight2BodyEn: string;
  highlight3TitleAr: string;
  highlight3TitleEn: string;
  highlight3BodyAr: string;
  highlight3BodyEn: string;
  buttonRadius: ButtonRadiusStyle;
  animationStyle: AnimationIntensity;
  instagramUrl: string | null;
  xUrl: string | null;
  mapsUrl: string | null;
}

export const DEFAULT_SITE_CUSTOMIZATION: SiteCustomizationConfig = {
  heroVideoEnabled: false,
  heroVideoUrl: null,
  heroImageUrl:
    "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=2000&q=85",
  heroEyebrowAr: "إقامة ملكية هادئة",
  heroEyebrowEn: "QUIET LUXURY SANCTUARY",
  heroCtaLabelAr: "احجز إقامتك الآن",
  heroCtaLabelEn: "Reserve Your Stay",
  featuredTitleAr: "الأجنحة والغرف المختارة",
  featuredTitleEn: "Curated Suites & Residences",
  highlight1TitleAr: "قلب الرياض النابض",
  highlight1TitleEn: "Heart of Riyadh",
  highlight1BodyAr: "موقع استثنائي على طريق الملك فهد يجمع بين الهدوء وسهولة الوصول.",
  highlight1BodyEn: "Steps from Riyadh's premier diplomatic and cultural landmarks.",
  highlight2TitleAr: "أفضل سعر مباشر",
  highlight2TitleEn: "Direct Privilege",
  highlight2BodyAr: "تأكيد فوري ومرونة مجانية دون وسطاء أو عمولات إضافية.",
  highlight2BodyEn: "Guaranteed best direct rate with instant booking confirmation.",
  highlight3TitleAr: "بوابة الغرفة الذكية",
  highlight3TitleEn: "Smart In-Room Hub",
  highlight3BodyAr: "تحكم كامل بخدمة الغرف والواي فاي وطلبات العناية عبر جوالك.",
  highlight3BodyEn: "Instant QR room access for Wi-Fi, dining, and concierge requests.",
  buttonRadius: "pill",
  animationStyle: "expressive",
  instagramUrl: null,
  xUrl: null,
  mapsUrl: null,
};

export function normalizeCustomization(raw: unknown): SiteCustomizationConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SITE_CUSTOMIZATION };
  const obj = raw as Record<string, unknown>;
  const root =
    obj.customization && typeof obj.customization === "object"
      ? (obj.customization as Record<string, unknown>)
      : obj;

  const str = (k: keyof SiteCustomizationConfig, fallback: string) =>
    typeof root[k] === "string" && (root[k] as string).trim().length > 0
      ? (root[k] as string).trim()
      : fallback;

  const optStr = (k: keyof SiteCustomizationConfig) =>
    typeof root[k] === "string" && (root[k] as string).trim().length > 0
      ? (root[k] as string).trim()
      : null;

  const br = root.buttonRadius;
  const buttonRadius: ButtonRadiusStyle =
    br === "pill" || br === "soft" || br === "sharp" ? br : "pill";

  const anim = root.animationStyle;
  const animationStyle: AnimationIntensity =
    anim === "subtle" || anim === "expressive" || anim === "minimal"
      ? anim
      : "expressive";

  return {
    heroVideoEnabled:
      typeof root.heroVideoEnabled === "boolean"
        ? root.heroVideoEnabled
        : DEFAULT_SITE_CUSTOMIZATION.heroVideoEnabled,
    heroVideoUrl: optStr("heroVideoUrl"),
    heroImageUrl: str("heroImageUrl", DEFAULT_SITE_CUSTOMIZATION.heroImageUrl),
    heroEyebrowAr: str("heroEyebrowAr", DEFAULT_SITE_CUSTOMIZATION.heroEyebrowAr),
    heroEyebrowEn: str("heroEyebrowEn", DEFAULT_SITE_CUSTOMIZATION.heroEyebrowEn),
    heroCtaLabelAr: str("heroCtaLabelAr", DEFAULT_SITE_CUSTOMIZATION.heroCtaLabelAr),
    heroCtaLabelEn: str("heroCtaLabelEn", DEFAULT_SITE_CUSTOMIZATION.heroCtaLabelEn),
    featuredTitleAr: str("featuredTitleAr", DEFAULT_SITE_CUSTOMIZATION.featuredTitleAr),
    featuredTitleEn: str("featuredTitleEn", DEFAULT_SITE_CUSTOMIZATION.featuredTitleEn),
    highlight1TitleAr: str("highlight1TitleAr", DEFAULT_SITE_CUSTOMIZATION.highlight1TitleAr),
    highlight1TitleEn: str("highlight1TitleEn", DEFAULT_SITE_CUSTOMIZATION.highlight1TitleEn),
    highlight1BodyAr: str("highlight1BodyAr", DEFAULT_SITE_CUSTOMIZATION.highlight1BodyAr),
    highlight1BodyEn: str("highlight1BodyEn", DEFAULT_SITE_CUSTOMIZATION.highlight1BodyEn),
    highlight2TitleAr: str("highlight2TitleAr", DEFAULT_SITE_CUSTOMIZATION.highlight2TitleAr),
    highlight2TitleEn: str("highlight2TitleEn", DEFAULT_SITE_CUSTOMIZATION.highlight2TitleEn),
    highlight2BodyAr: str("highlight2BodyAr", DEFAULT_SITE_CUSTOMIZATION.highlight2BodyAr),
    highlight2BodyEn: str("highlight2BodyEn", DEFAULT_SITE_CUSTOMIZATION.highlight2BodyEn),
    highlight3TitleAr: str("highlight3TitleAr", DEFAULT_SITE_CUSTOMIZATION.highlight3TitleAr),
    highlight3TitleEn: str("highlight3TitleEn", DEFAULT_SITE_CUSTOMIZATION.highlight3TitleEn),
    highlight3BodyAr: str("highlight3BodyAr", DEFAULT_SITE_CUSTOMIZATION.highlight3BodyAr),
    highlight3BodyEn: str("highlight3BodyEn", DEFAULT_SITE_CUSTOMIZATION.highlight3BodyEn),
    buttonRadius,
    animationStyle,
    instagramUrl: optStr("instagramUrl"),
    xUrl: optStr("xUrl"),
    mapsUrl: optStr("mapsUrl"),
  };
}

export interface PublicHotelSettings {
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  cityAr: string;
  cityEn: string;
  countryAr: string;
  countryEn: string;
  addressAr: string;
  addressEn: string;
  currency: string;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  contactPhone: string;
  contactEmail: string;
  whatsappNumber: string | null;
  checkInTime: string;
  checkOutTime: string;
  customization: SiteCustomizationConfig;
  updatedAt?: string;
}

export const DEFAULT_PUBLIC_HOTEL: PublicHotelSettings = {
  nameAr: "فندق القصر الملكي",
  nameEn: "Al-Qasr Royal Hotel",
  taglineAr: "ضيافة سعودية فاخرة وتجربة إقامة ذكية",
  taglineEn: "Luxury Saudi Hospitality & Smart Stay Experience",
  cityAr: "الرياض",
  cityEn: "Riyadh",
  countryAr: "المملكة العربية السعودية",
  countryEn: "Saudi Arabia",
  addressAr: "طريق الملك فهد، حي العليا، الرياض 12214",
  addressEn: "King Fahd Road, Al Olaya, Riyadh 12214",
  currency: "SAR",
  logoUrl: null,
  primaryColor: "#121212",
  accentColor: "#C5A059",
  contactPhone: "+966115550100",
  contactEmail: "concierge@alqasr-hotel.sa",
  whatsappNumber: "+966505550100",
  checkInTime: "15:00",
  checkOutTime: "12:00",
  customization: DEFAULT_SITE_CUSTOMIZATION,
};

export interface PublicRoomTypeItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  basePrice: number;
  maxAdults: number;
  maxChildren: number;
  sizeSqm: number;
  bedType: string;
  viewType: string;
  amenities: string[];
  images: string[];
  panoramaUrl: string;
  cancellationPolicyAr: string;
  cancellationPolicyEn: string;
  totalBookableRooms: number;
  remainingRooms: number | null;
  available: boolean;
  fitsOccupancy: boolean;
}
