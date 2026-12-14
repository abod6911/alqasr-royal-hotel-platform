export const CORE_FEATURE_FLAG_KEYS = [
  "enable_online_payments",
  "enable_room_service",
  "enable_in_room_wifi_portal",
  "enable_housekeeping_requests",
  "enable_promo_codes",
  "enable_guest_reviews",
  "enable_multilingual_switcher",
  "enable_360_room_tour",
  "enable_hero_video",
  "maintenance_mode",
] as const;

export type FeatureFlagKey = (typeof CORE_FEATURE_FLAG_KEYS)[number];

export type FeatureFlagMap = Record<FeatureFlagKey, boolean>;

export interface FeatureFlagDefinition {
  key: FeatureFlagKey;
  defaultEnabled: boolean;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  descriptionEn: string;
}

export const FEATURE_FLAG_DEFINITIONS: Record<
  FeatureFlagKey,
  FeatureFlagDefinition
> = {
  enable_online_payments: {
    key: "enable_online_payments",
    defaultEnabled: true,
    labelAr: "المدفوعات الإلكترونية",
    labelEn: "Online Payments",
    descriptionAr: "تفعيل الدفع الإلكتروني عبر البطاقات وApple Pay ومدى عند الحجز المباشر.",
    descriptionEn: "Enable online card, Apple Pay, and Mada checkout during direct booking.",
  },
  enable_room_service: {
    key: "enable_room_service",
    defaultEnabled: true,
    labelAr: "خدمة الغرف",
    labelEn: "Room Service",
    descriptionAr: "تفعيل قائمة الطعام وطلبات خدمة الغرف من بوابة الغرفة الذكية.",
    descriptionEn: "Enable in-room dining menu browsing and room service ordering.",
  },
  enable_in_room_wifi_portal: {
    key: "enable_in_room_wifi_portal",
    defaultEnabled: true,
    labelAr: "بوابة واي فاي الغرف",
    labelEn: "In-Room Wi-Fi Portal",
    descriptionAr: "عرض بيانات شبكة الواي فاي المشفرة للضيوف المسجلين داخل الغرفة.",
    descriptionEn: "Allow verified in-room guests to view decrypted hotel Wi-Fi credentials.",
  },
  enable_housekeeping_requests: {
    key: "enable_housekeeping_requests",
    defaultEnabled: true,
    labelAr: "طلبات التدبير المنزلي",
    labelEn: "Housekeeping Requests",
    descriptionAr: "تمكين الضيوف من طلب التنظيف والمناشف والمستلزمات والصيانة.",
    descriptionEn: "Allow guests to submit cleaning, towels, amenities, and maintenance requests.",
  },
  enable_promo_codes: {
    key: "enable_promo_codes",
    defaultEnabled: true,
    labelAr: "رموز الخصم الترويجية",
    labelEn: "Promo Codes",
    descriptionAr: "تفعيل إدخال وتطبيق أكواد الخصم أثناء الحجز المباشر.",
    descriptionEn: "Enable promotional discount codes during direct booking checkout.",
  },
  enable_guest_reviews: {
    key: "enable_guest_reviews",
    defaultEnabled: true,
    labelAr: "تقييمات الضيوف",
    labelEn: "Guest Reviews",
    descriptionAr: "تفعيل جمع وعرض تقييمات الضيوف بعد المغادرة.",
    descriptionEn: "Enable verified guest review collection and display after checkout.",
  },
  enable_multilingual_switcher: {
    key: "enable_multilingual_switcher",
    defaultEnabled: true,
    labelAr: "مبدل اللغة (عربي / إنجليزي)",
    labelEn: "Multilingual Switcher",
    descriptionAr: "تفعيل التبديل بين اللغة العربية (RTL) والإنجليزية (LTR).",
    descriptionEn: "Enable switching between Arabic (RTL) and English (LTR).",
  },
  enable_360_room_tour: {
    key: "enable_360_room_tour",
    defaultEnabled: true,
    labelAr: "جولة الغرف التفاعلية 360°",
    labelEn: "360° Interactive Room Tour",
    descriptionAr:
      "تمكين الضيوف من استعراض الغرف بزاوية 360° من جميع الاتجاهات مباشرة قبل فتح صفحة الغرفة الكاملة.",
    descriptionEn:
      "Allow guests to explore rooms in interactive 360° panoramic view from all angles before opening the full suite page.",
  },
  enable_hero_video: {
    key: "enable_hero_video",
    defaultEnabled: true,
    labelAr: "فيديو الواجهة الترحيبي (Hero Video)",
    labelEn: "Hero Welcome Video",
    descriptionAr:
      "عرض فيديو ترحيبي تلقائي لصاحب الفندق في أعلى الصفحة الرئيسية عند إدخال رابط فيديو في التخصيص.",
    descriptionEn:
      "Display the owner's ambient welcome video in the hero section when configured in customization.",
  },
  maintenance_mode: {
    key: "maintenance_mode",
    defaultEnabled: false,
    labelAr: "وضع الصيانة الشامل",
    labelEn: "Maintenance Mode",
    descriptionAr: "إيقاف الحجوزات العامة والواجهات مؤقتاً لأعمال الصيانة.",
    descriptionEn: "Temporarily pause public bookings and portals for scheduled maintenance.",
  },
};

export const DEFAULT_FEATURE_FLAGS: FeatureFlagMap = {
  enable_online_payments: true,
  enable_room_service: true,
  enable_in_room_wifi_portal: true,
  enable_housekeeping_requests: true,
  enable_promo_codes: true,
  enable_guest_reviews: true,
  enable_multilingual_switcher: true,
  enable_360_room_tour: true,
  enable_hero_video: true,
  maintenance_mode: false,
};

export function isKnownFeatureFlagKey(value: string): value is FeatureFlagKey {
  return (CORE_FEATURE_FLAG_KEYS as readonly string[]).includes(value);
}
