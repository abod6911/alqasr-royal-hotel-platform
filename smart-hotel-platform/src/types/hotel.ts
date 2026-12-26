export type LanguageCode = "ar" | "en" | "fr" | "tr";

export interface LocalizedText {
  ar: string;
  en: string;
  fr?: string;
  tr?: string;
}

export type ThemePreset = "clean-white-charcoal" | "royal-black-gold";

export interface FeatureFlags {
  enablePublicBookingWebsite: boolean;
  enableUpsellsModule: boolean;
  enableAutoTranslation: boolean;
  enableRoomPinSecurity: boolean;
  enableDemoBar: boolean;
}

export type FeatureFlagKey = keyof FeatureFlags;

export type RoomStatus =
  | "available"
  | "occupied"
  | "pending_payment"
  | "needs_cleaning"
  | "do_not_disturb"
  | "under_maintenance";

export type StaffRole =
  | "manager"
  | "reception"
  | "kitchen"
  | "room_service"
  | "housekeeping"
  | "maintenance";

export type RolePasscodeHashes = Record<StaffRole, string>;

export type RequestDepartment =
  | "kitchen"
  | "room_service"
  | "housekeeping"
  | "maintenance"
  | "reception";

export type RequestStatus =
  | "received"
  | "in_progress"
  | "ready_for_delivery"
  | "on_the_way"
  | "completed"
  | "approved"
  | "declined";

export type RequestKind =
  | "room_service"
  | "quick_request"
  | "maintenance"
  | "upsell"
  | "concierge_message";

export interface RoomCategory {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  bedType: LocalizedText;
  capacity: number;
  sizeSqm: number;
  nightlyRate: number;
  amenities: LocalizedText[];
  imageUrl: string;
  panoramaTitle: LocalizedText;
  panoramaPreset: "royal-suite" | "executive-king" | "deluxe-twin" | "family-residence";
}

export interface Room {
  id: string;
  roomNumber: string;
  floor: number;
  categoryId: string;
  status: RoomStatus;
  pinCode: string;
  guestName?: string;
  guestPhoneLast4?: string;
  checkInDate?: string;
  checkOutDate?: string;
  notes?: string;
}

export type MenuCategoryKey = "breakfast" | "mains" | "beverages" | "desserts";

export interface MenuItem {
  id: string;
  category: MenuCategoryKey;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  prepMinutes: number;
  dietaryTags: string[];
  imageUrl: string;
  available: boolean;
}

export type UpsellCategory =
  | "late_checkout"
  | "stay_extension"
  | "room_upgrade"
  | "occasion_package"
  | "paid_service";

export interface UpsellOffer {
  id: string;
  category: UpsellCategory;
  title: LocalizedText;
  description: LocalizedText;
  price: number;
  originalPrice?: number;
  badge?: LocalizedText;
  imageUrl?: string;
  available: boolean;
  requiresApproval: boolean;
}

export interface OrderCartLine {
  itemId: string;
  name: LocalizedText;
  quantity: number;
  unitPrice: number;
  notes?: string;
}

export interface GuestRequest {
  id: string;
  roomNumber: string;
  kind: RequestKind;
  department: RequestDepartment;
  status: RequestStatus;
  title: LocalizedText;
  originalLang: LanguageCode;
  originalText: string;
  translatedLang: "ar" | "en";
  translatedText: string;
  items?: OrderCartLine[];
  maintenanceCategory?: "ac" | "lighting" | "plumbing" | "tv_wifi" | "other";
  photoDataUrl?: string;
  photoPath?: string;
  upsellOfferId?: string;
  upsellCategory?: UpsellCategory;
  amount?: number;
  estimatedMinutes?: number;
  createdAt: string;
  updatedAt?: string;
  acceptedAt?: string;
  completedAt?: string;
}

export interface HotelEvent {
  id: string;
  title: LocalizedText;
  timeLabel: string;
  location: LocalizedText;
  description: LocalizedText;
  dayTag: LocalizedText;
}

export interface FaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export type CityPlaceCategory = "cafe" | "restaurant" | "pharmacy" | "landmark";

export interface CityGuidePlace {
  id: string;
  category: CityPlaceCategory;
  name: LocalizedText;
  description: LocalizedText;
  distanceLabel: string;
  rating: number;
  mapQuery: string;
  isFeaturedPartner: boolean;
}

export interface DirectBooking {
  id: string;
  bookingRef: string;
  categoryId: string;
  assignedRoomNumber: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestsCount: number;
  promoCode?: string;
  subtotal: number;
  discountAmount: number;
  vatAmount: number;
  totalAmount: number;
  paymentProvider: "moyasar" | "hyperpay" | "tap" | "stripe" | "pay_at_hotel";
  paymentStatus: "paid" | "pending_payment" | "refunded";
  bookingStatus?: "pending" | "confirmed" | "checked_in" | "checked_out" | "cancelled";
  policyAccepted: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  hotelId: string | null;
  actorUserId: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ActiveStaySessionSummary {
  id: string;
  roomId: string;
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
  expiresAt: string;
}

export type BreakfastMode = "free_buffet" | "paid_buffet" | "none";

export type CardRadiusStyle = "sharp" | "squircle" | "pill";

export type FontStylePreset = "editorial" | "modern";

export interface HotelSettings {
  hotelName: LocalizedText;
  tagline: LocalizedText;
  logoText: string;
  logoImageUrl: string;
  themePreset: ThemePreset;
  accentColor: string;
  highlightColor: string;
  cardRadiusStyle: CardRadiusStyle;
  fontStyle: FontStylePreset;
  currency: string;
  city: LocalizedText;
  address: LocalizedText;
  latitude: number;
  longitude: number;
  phone: string;
  whatsapp: string;
  wifiSsid: string;
  wifiPassword: string;
  breakfastMode: BreakfastMode;
  buffetAvailable: boolean;
  breakfastHours: string;
  breakfastLocation: LocalizedText;
  breakfastPrice: number;
  preCheckoutStartHour: number;
  preCheckoutEndHour: number;
  slaMinutesThreshold: number;
  requirePinForPaidOrders: boolean;
  externalReviewLink: string;
  heroImageUrl: string;
  galleryImages: string[];
  superAdminPasscode: string;
  staffPasscodeHash: string;
  rolePasscodeHashes: RolePasscodeHashes;
  superAdminPasscodeHash: string;
}

export interface HotelPlatformState {
  version: number;
  featureFlags: FeatureFlags;
  settings: HotelSettings;
  categories: RoomCategory[];
  rooms: Room[];
  menu: MenuItem[];
  upsells: UpsellOffer[];
  requests: GuestRequest[];
  events: HotelEvent[];
  faqs: FaqItem[];
  cityGuide: CityGuidePlace[];
  bookings: DirectBooking[];
  lastUpdatedAt: string;
}
