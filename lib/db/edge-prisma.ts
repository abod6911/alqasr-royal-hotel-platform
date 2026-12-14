import crypto from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  CORE_FEATURE_FLAG_KEYS,
  FEATURE_FLAG_DEFINITIONS,
} from "../feature-flags/constants";
import { resolveRoomImages } from "../public/room-media";
import { encryptSecret } from "../security/crypto";
import { createSignedStayToken } from "../security/tokens";

const KV_KEY = "alqasr_edge_state_v1";

interface KvNamespaceLike {
  get(key: string, type: "json"): Promise<unknown>;
  put(key: string, value: string): Promise<void>;
}

/**
 * Minimal Decimal implementation compatible with Prisma Decimal usages
 * (`toString`, `toFixed`, `Number(...)`, `mul`, `add`).
 */
export class EdgeDecimal {
  private readonly num: number;

  constructor(value: number | string | EdgeDecimal) {
    if (value instanceof EdgeDecimal) {
      this.num = value.num;
    } else {
      const parsed = Number(value);
      this.num = Number.isFinite(parsed) ? parsed : 0;
    }
  }

  toString(): string {
    return this.num.toFixed(2);
  }

  toFixed(digits = 2): string {
    return this.num.toFixed(digits);
  }

  valueOf(): number {
    return this.num;
  }

  toJSON(): string {
    return this.toString();
  }

  mul(other: number | string | EdgeDecimal): EdgeDecimal {
    return new EdgeDecimal(this.num * Number(other));
  }

  add(other: number | string | EdgeDecimal): EdgeDecimal {
    return new EdgeDecimal(this.num + Number(other));
  }
}

interface EdgeState {
  version: number;
  hotelSettings: Array<Record<string, unknown>>;
  users: Array<Record<string, unknown>>;
  featureFlags: Array<Record<string, unknown>>;
  roomTypes: Array<Record<string, unknown>>;
  rooms: Array<Record<string, unknown>>;
  bookings: Array<Record<string, unknown>>;
  staySessions: Array<Record<string, unknown>>;
  roomServiceCategories: Array<Record<string, unknown>>;
  roomServiceItems: Array<Record<string, unknown>>;
  roomServiceOrders: Array<Record<string, unknown>>;
  roomServiceOrderItems: Array<Record<string, unknown>>;
  housekeepingRequests: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
}

type TableKey = keyof Omit<EdgeState, "version">;

const DATE_FIELDS = new Set([
  "createdAt",
  "updatedAt",
  "lastLoginAt",
  "checkInDate",
  "checkOutDate",
  "paidAt",
  "expiresAt",
  "revokedAt",
]);

const DECIMAL_FIELDS = new Set([
  "basePrice",
  "totalAmount",
  "price",
  "unitPrice",
  "lineTotal",
]);

function addUtcDays(base: Date, days: number): Date {
  const d = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate())
  );
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function createInitialState(): EdgeState {
  const now = new Date();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );

  const platformId = "00000000-0000-4000-8000-000000000001";
  const ownerId = "00000000-0000-4000-8000-000000000002";
  const receptionId = "00000000-0000-4000-8000-000000000003";

  const roomTypeSeeds = [
    {
      id: "00000000-0000-4000-8000-000000000101",
      slug: "deluxe-king",
      nameAr: "غرفة ديلوكس كينج",
      nameEn: "Deluxe King Room",
      descriptionAr: "غرفة فاخرة بسرير كينج وإطلالة على أفق الرياض.",
      descriptionEn: "Luxury king room featuring panoramic Riyadh skyline views.",
      basePrice: 850,
      maxAdults: 2,
      maxChildren: 1,
      sizeSqm: 42,
      bedType: "1 King Bed",
      viewType: "City Skyline",
      rooms: [
        { id: "00000000-0000-4000-8000-000000000201", roomNumber: "101", floor: 1 },
        { id: "00000000-0000-4000-8000-000000000202", roomNumber: "102", floor: 1 },
      ],
    },
    {
      id: "00000000-0000-4000-8000-000000000102",
      slug: "premier-twin",
      nameAr: "غرفة بريميير توين",
      nameEn: "Premier Twin Room",
      descriptionAr: "غرفة أنيقة بسريرين منفصلين وتجهيزات عمل متكاملة.",
      descriptionEn: "Refined twin-bed room tailored for comfort and business stays.",
      basePrice: 920,
      maxAdults: 2,
      maxChildren: 2,
      sizeSqm: 46,
      bedType: "2 Queen Beds",
      viewType: "Garden Courtyard",
      rooms: [
        { id: "00000000-0000-4000-8000-000000000203", roomNumber: "103", floor: 1 },
        { id: "00000000-0000-4000-8000-000000000204", roomNumber: "104", floor: 1 },
      ],
    },
    {
      id: "00000000-0000-4000-8000-000000000103",
      slug: "executive-club",
      nameAr: "غرفة النادي التنفيذي",
      nameEn: "Executive Club Room",
      descriptionAr: "تشمل دخولاً حصرياً لصالة رجال الأعمال وإفطاراً مجانياً.",
      descriptionEn: "Includes exclusive Executive Lounge access and breakfast.",
      basePrice: 1250,
      maxAdults: 2,
      maxChildren: 1,
      sizeSqm: 54,
      bedType: "1 King Bed",
      viewType: "King Fahd Boulevard",
      rooms: [
        { id: "00000000-0000-4000-8000-000000000205", roomNumber: "201", floor: 2 },
        { id: "00000000-0000-4000-8000-000000000206", roomNumber: "202", floor: 2 },
      ],
    },
    {
      id: "00000000-0000-4000-8000-000000000104",
      slug: "diplomatic-suite",
      nameAr: "الجناح الدبلوماسي",
      nameEn: "Diplomatic Suite",
      descriptionAr: "صالة استقبال مستقلة وغرفة نوم رئيسية بتصميم ملكي هادئ.",
      descriptionEn: "Separate private salon and master suite in calm royal elegance.",
      basePrice: 1950,
      maxAdults: 3,
      maxChildren: 2,
      sizeSqm: 85,
      bedType: "1 King Bed + Lounge",
      viewType: "Panoramic Tower View",
      rooms: [
        { id: "00000000-0000-4000-8000-000000000207", roomNumber: "203", floor: 2 },
        { id: "00000000-0000-4000-8000-000000000208", roomNumber: "204", floor: 2 },
      ],
    },
    {
      id: "00000000-0000-4000-8000-000000000105",
      slug: "royal-family-suite",
      nameAr: "الجناح العائلي الملكي",
      nameEn: "Royal Family Suite",
      descriptionAr: "جناح من غرفتي نوم وغرفة معيشة رحبة يناسب العائلات.",
      descriptionEn: "Two-bedroom luxury residence with spacious dining and living salon.",
      basePrice: 2800,
      maxAdults: 4,
      maxChildren: 3,
      sizeSqm: 130,
      bedType: "1 King + 2 Twin Beds",
      viewType: "Royal Terrace View",
      rooms: [
        { id: "00000000-0000-4000-8000-000000000209", roomNumber: "301", floor: 3 },
        { id: "00000000-0000-4000-8000-000000000210", roomNumber: "302", floor: 3 },
      ],
    },
    {
      id: "00000000-0000-4000-8000-000000000106",
      slug: "al-qasr-penthouse",
      nameAr: "بنتهاوس القصر الملكي",
      nameEn: "Al-Qasr Royal Penthouse",
      descriptionAr: "قمة الفخامة مع تراس بانورامي وخدمة كونسيرج خاصة.",
      descriptionEn: "Top-floor sanctuary with private terrace and dedicated butler service.",
      basePrice: 4500,
      maxAdults: 4,
      maxChildren: 2,
      sizeSqm: 210,
      bedType: "2 King Beds + Terrace",
      viewType: "360° Riyadh Skyline",
      rooms: [
        { id: "00000000-0000-4000-8000-000000000211", roomNumber: "303", floor: 3 },
        { id: "00000000-0000-4000-8000-000000000212", roomNumber: "304", floor: 3 },
      ],
    },
  ];

  const roomTypes: Array<Record<string, unknown>> = [];
  const rooms: Array<Record<string, unknown>> = [];

  roomTypeSeeds.forEach((rt, idx) => {
    roomTypes.push({
      id: rt.id,
      slug: rt.slug,
      nameAr: rt.nameAr,
      nameEn: rt.nameEn,
      descriptionAr: rt.descriptionAr,
      descriptionEn: rt.descriptionEn,
      basePrice: new EdgeDecimal(rt.basePrice),
      maxAdults: rt.maxAdults,
      maxChildren: rt.maxChildren,
      sizeSqm: rt.sizeSqm,
      bedType: rt.bedType,
      viewType: rt.viewType,
      amenities: [
        "wifi_high_speed",
        "smart_tv",
        "espresso_machine",
        "rain_shower",
        "safe_box",
      ],
      images: resolveRoomImages(rt.slug, []),
      cancellationPolicyAr: "إلغاء مجاني قبل 24 ساعة من موعد الوصول.",
      cancellationPolicyEn: "Free cancellation up to 24 hours prior to check-in.",
      isActive: true,
      sortOrder: idx + 1,
      createdAt: now,
      updatedAt: now,
    });

    rt.rooms.forEach((rm) => {
      rooms.push({
        id: rm.id,
        roomNumber: rm.roomNumber,
        roomTypeId: rt.id,
        floor: rm.floor,
        status: rm.roomNumber === "201" ? "OCCUPIED" : "AVAILABLE",
        notes: null,
        createdAt: now,
        updatedAt: now,
      });
    });
  });

  const catBreakfast = "00000000-0000-4000-8000-000000000301";
  const catMains = "00000000-0000-4000-8000-000000000302";
  const catBev = "00000000-0000-4000-8000-000000000303";

  const roomServiceCategories = [
    {
      id: catBreakfast,
      slug: "breakfast-bakery",
      nameAr: "الإفطار والمخبوزات",
      nameEn: "Breakfast & Bakery",
      descriptionAr: "إفطار طازج يُقدّم في غرفتك.",
      descriptionEn: "Freshly prepared breakfast delivered to your suite.",
      sortOrder: 1,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: catMains,
      slug: "main-courses",
      nameAr: "الأطباق الرئيسية",
      nameEn: "Main Courses",
      descriptionAr: "أطباق عالمية وسعودية فاخرة طوال اليوم.",
      descriptionEn: "All-day Saudi & international signature dining.",
      sortOrder: 2,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: catBev,
      slug: "beverages-desserts",
      nameAr: "المشروبات والحلويات",
      nameEn: "Beverages & Desserts",
      descriptionAr: "قهوة سعودية أصيلة، عصائر طازجة، وحلويات فاخرة.",
      descriptionEn: "Authentic Saudi coffee, fresh juices, and fine desserts.",
      sortOrder: 3,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const roomServiceItems = [
    {
      id: "00000000-0000-4000-8000-000000000401",
      categoryId: catBreakfast,
      nameAr: "إفطار القصر العربي الملكي",
      nameEn: "Al-Qasr Royal Arabic Breakfast",
      descriptionAr: "شكشوكة، لبنة بالزعتر، أجبان، زيتون، وعسل سدر مع خبز التنور.",
      descriptionEn: "Shakshuka, zaatar labneh, artisanal cheeses, Sidr honey & warm bread.",
      price: new EdgeDecimal(115),
      imageUrl: null,
      isAvailable: true,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "00000000-0000-4000-8000-000000000402",
      categoryId: catBreakfast,
      nameAr: "إفطار كونتيننتال كلاسيك",
      nameEn: "Classic Continental Breakfast",
      descriptionAr: "كرواسون فرنسي، مربى موسمية، فواكه طازجة، وقهوة مختصة.",
      descriptionEn: "French croissants, seasonal preserves, fresh fruit & specialty coffee.",
      price: new EdgeDecimal(95),
      imageUrl: null,
      isAvailable: true,
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "00000000-0000-4000-8000-000000000403",
      categoryId: catMains,
      nameAr: "كبسة لحم نعيمي بالزعفران",
      nameEn: "Saffron Naimi Lamb Kabsa",
      descriptionAr: "لحم نعيمي مطهو ببطء مع أرز بسمتي بالزعفران وصلصة الدقوس.",
      descriptionEn: "Slow-braised lamb served over saffron basmati rice & spiced daqoos.",
      price: new EdgeDecimal(165),
      imageUrl: null,
      isAvailable: true,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "00000000-0000-4000-8000-000000000404",
      categoryId: catMains,
      nameAr: "ستيك ريب آي مشوي (واغيو)",
      nameEn: "Grilled Wagyu Ribeye Steak",
      descriptionAr: "يقدم مع هريس البطاطس بالكمأة وخضار مشوية.",
      descriptionEn: "Served with truffle mashed potatoes and charred seasonal vegetables.",
      price: new EdgeDecimal(245),
      imageUrl: null,
      isAvailable: true,
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "00000000-0000-4000-8000-000000000405",
      categoryId: catBev,
      nameAr: "دلة قهوة سعودية مع تمر خلاص",
      nameEn: "Saudi Coffee Dallah & Khalas Dates",
      descriptionAr: "قهوة سعودية بالهيل والزعفران تقدم مع تمور الأحساء الفاخرة.",
      descriptionEn: "Cardamom & saffron Saudi coffee served with premium Khalas dates.",
      price: new EdgeDecimal(65),
      imageUrl: null,
      isAvailable: true,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "00000000-0000-4000-8000-000000000406",
      categoryId: catBev,
      nameAr: "عصير برتقال ورمان طازج",
      nameEn: "Fresh Pomegranate & Orange Juice",
      descriptionAr: "معصور طازجاً عند الطلب بدون سكر مضاف.",
      descriptionEn: "Cold-pressed to order with zero added sugar.",
      price: new EdgeDecimal(42),
      imageUrl: null,
      isAvailable: true,
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const bookingUnpaidId = "00000000-0000-4000-8000-000000000501";
  const bookingPaidId = "00000000-0000-4000-8000-000000000502";
  const bookingCheckedInId = "00000000-0000-4000-8000-000000000503";
  const staySessionId = "00000000-0000-4000-8000-000000000601";
  const stayExpires = addUtcDays(today, 3);
  const { tokenHash } = createSignedStayToken({
    staySessionId,
    roomId: "00000000-0000-4000-8000-000000000205",
    roomNumber: "201",
    expiresAt: stayExpires,
  });

  const bookings = [
    {
      id: bookingUnpaidId,
      bookingRef: "QSR-2026-1001",
      roomTypeId: "00000000-0000-4000-8000-000000000101",
      assignedRoomId: null,
      guestFullName: "خالد عبدالله الدوسري",
      guestPhone: "+966551112233",
      guestEmail: "khalid.dosari@example.sa",
      checkInDate: addUtcDays(today, 0),
      checkOutDate: addUtcDays(today, 3),
      adults: 2,
      children: 1,
      specialRequests: "غرفة هادئة في طابق مرتفع",
      totalAmount: new EdgeDecimal(2550),
      bookingStatus: "PENDING",
      paymentStatus: "UNPAID",
      paymentMethod: null,
      paymentReference: null,
      paidAt: null,
      processedByUserId: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: bookingPaidId,
      bookingRef: "QSR-2026-1002",
      roomTypeId: "00000000-0000-4000-8000-000000000101",
      assignedRoomId: null,
      guestFullName: "Sarah Elizabeth Al-Mansoor",
      guestPhone: "+966552223344",
      guestEmail: "sarah.mansoor@example.com",
      checkInDate: addUtcDays(today, 1),
      checkOutDate: addUtcDays(today, 4),
      adults: 2,
      children: 0,
      specialRequests: "Late airport arrival around 22:00.",
      totalAmount: new EdgeDecimal(2550),
      bookingStatus: "CONFIRMED",
      paymentStatus: "PAID_ONLINE",
      paymentMethod: "ONLINE_CARD",
      paymentReference: "PAY-ONLINE-20261213-A1",
      paidAt: now,
      processedByUserId: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: bookingCheckedInId,
      bookingRef: "QSR-2026-1003",
      roomTypeId: "00000000-0000-4000-8000-000000000103",
      assignedRoomId: "00000000-0000-4000-8000-000000000205",
      guestFullName: "طارق بن محمد الحربي",
      guestPhone: "+966553334455",
      guestEmail: "tariq.harbi@example.sa",
      checkInDate: addUtcDays(today, -1),
      checkOutDate: addUtcDays(today, 2),
      adults: 2,
      children: 0,
      specialRequests: "وسائد إضافية وقهوة سعودية عند الوصول.",
      totalAmount: new EdgeDecimal(3750),
      bookingStatus: "CHECKED_IN",
      paymentStatus: "PAID_AT_RECEPTION",
      paymentMethod: "MADA",
      paymentReference: "MADA-REC-88412",
      paidAt: addUtcDays(today, -1),
      processedByUserId: receptionId,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const staySessions = [
    {
      id: staySessionId,
      bookingId: bookingCheckedInId,
      roomId: "00000000-0000-4000-8000-000000000205",
      accessPinHash: "$2b$10$6zr95LXcCZ1c49KYJch4suSa4UBPtFD8mnoWg04uVICtk6DwzAzDG", // 482910
      signedTokenHash: tokenHash,
      isActive: true,
      expiresAt: stayExpires,
      revokedAt: null,
      createdAt: now,
    },
  ];

  return {
    version: 1,
    hotelSettings: [
      {
        id: "default",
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
        defaultLocale: "ar",
        timezone: "Asia/Riyadh",
        logoUrl: null,
        primaryColor: "#121212",
        accentColor: "#C5A059",
        contactPhone: "+966115550100",
        contactEmail: "concierge@alqasr-hotel.sa",
        whatsappNumber: "+966505550100",
        checkInTime: "15:00",
        checkOutTime: "12:00",
        wifiSsid: "AlQasr-Royal-Guest-5G",
        wifiPasswordEncrypted: encryptSecret("AlQasr@Royal2026!"),
        directoryInfo: {
          conciergeExtension: "100",
          roomServiceExtension: "200",
          housekeepingExtension: "300",
          spaHours: "09:00 - 23:00",
          breakfastHours: "06:30 - 10:30",
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
    users: [
      {
        id: platformId,
        fullName: "سلطان العتيبي — مالك المنصة",
        email: "platform@alqasr-hotel.sa",
        phone: "+966500000001",
        passwordHash: "$2b$10$ShQ5ixZtTfZGmkFlMSJRtOxo.3aa/PU5yJ17/9WLn5Z.FVCt72QUa",
        role: "PLATFORM_OWNER",
        isActive: true,
        sessionVersion: 1,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: ownerId,
        fullName: "فهد آل سعود — مالك الفندق",
        email: "owner@alqasr-hotel.sa",
        phone: "+966500000002",
        passwordHash: "$2b$10$0K//voH4lgxlL/6rDABq5e8soY.X32Zp6wMyLTpSS7kdyhWNbomh2",
        role: "HOTEL_OWNER",
        isActive: true,
        sessionVersion: 1,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: receptionId,
        fullName: "نورة القحطاني — موظفة الاستقبال",
        email: "reception@alqasr-hotel.sa",
        phone: "+966500000003",
        passwordHash: "$2b$10$/Xr3Q.lanFENAUecfFdPaecSLYsYolyObK7lFk/jVPS50O5XRv1r2",
        role: "RECEPTIONIST",
        isActive: true,
        sessionVersion: 1,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    featureFlags: CORE_FEATURE_FLAG_KEYS.map((key, idx) => ({
      id: `00000000-0000-4000-8000-00000000070${idx + 1}`,
      key,
      isEnabled: FEATURE_FLAG_DEFINITIONS[key].defaultEnabled,
      descriptionAr: FEATURE_FLAG_DEFINITIONS[key].descriptionAr,
      descriptionEn: FEATURE_FLAG_DEFINITIONS[key].descriptionEn,
      updatedById: platformId,
      updatedAt: now,
    })),
    roomTypes,
    rooms,
    bookings,
    staySessions,
    roomServiceCategories,
    roomServiceItems,
    roomServiceOrders: [],
    roomServiceOrderItems: [],
    housekeepingRequests: [],
    auditLogs: [],
  };
}

function reviveValue(key: string, val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (DATE_FIELDS.has(key) && typeof val === "string") {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d;
  }
  if (DECIMAL_FIELDS.has(key) && (typeof val === "number" || typeof val === "string")) {
    return new EdgeDecimal(val);
  }
  return val;
}

function reviveState(raw: unknown): EdgeState | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const keys: TableKey[] = [
    "hotelSettings",
    "users",
    "featureFlags",
    "roomTypes",
    "rooms",
    "bookings",
    "staySessions",
    "roomServiceCategories",
    "roomServiceItems",
    "roomServiceOrders",
    "roomServiceOrderItems",
    "housekeepingRequests",
    "auditLogs",
  ];
  const initial = createInitialState();
  for (const k of keys) {
    const arr = obj[k];
    if (Array.isArray(arr)) {
      initial[k] = arr.map((row) => {
        if (!row || typeof row !== "object") return {};
        const out: Record<string, unknown> = {};
        for (const [rk, rv] of Object.entries(row as Record<string, unknown>)) {
          out[rk] = reviveValue(rk, rv);
        }
        return out;
      });
    }
  }
  initial.version = typeof obj.version === "number" ? obj.version : 1;

  // Ensure new feature flags are seamlessly added to existing KV snapshots
  const existingFlagKeys = new Set(
    initial.featureFlags.map((f) => String(f.key))
  );
  for (const key of CORE_FEATURE_FLAG_KEYS) {
    if (!existingFlagKeys.has(key)) {
      initial.featureFlags.push({
        id: crypto.randomUUID(),
        key,
        isEnabled: FEATURE_FLAG_DEFINITIONS[key].defaultEnabled,
        descriptionAr: FEATURE_FLAG_DEFINITIONS[key].descriptionAr,
        descriptionEn: FEATURE_FLAG_DEFINITIONS[key].descriptionEn,
        updatedById: "00000000-0000-4000-8000-000000000001",
        updatedAt: new Date(),
      });
    }
  }

  return initial;
}

const globalEdge = globalThis as unknown as {
  __alqasrEdgeState?: EdgeState;
};

async function getKvBinding(): Promise<KvNamespaceLike | null> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as Record<string, unknown> | undefined;
    const kv = env?.HOTEL_STATE as KvNamespaceLike | undefined;
    if (kv && typeof kv.get === "function" && typeof kv.put === "function") {
      return kv;
    }
  } catch {
    // Not running inside Cloudflare Workers request context (e.g. local Node/tsx)
  }
  return null;
}

async function loadState(): Promise<EdgeState> {
  const kv = await getKvBinding();
  if (kv) {
    try {
      const remote = await kv.get(KV_KEY, "json");
      const revived = reviveState(remote);
      if (revived) {
        if (
          globalEdge.__alqasrEdgeState &&
          globalEdge.__alqasrEdgeState.version > revived.version
        ) {
          return globalEdge.__alqasrEdgeState;
        }
        globalEdge.__alqasrEdgeState = revived;
        return revived;
      }
      const fresh = createInitialState();
      globalEdge.__alqasrEdgeState = fresh;
      await kv.put(KV_KEY, JSON.stringify(fresh)).catch(() => null);
      return fresh;
    } catch {
      // Fallback to isolate memory if KV is temporarily unavailable
    }
  }

  if (!globalEdge.__alqasrEdgeState) {
    globalEdge.__alqasrEdgeState = createInitialState();
  }
  return globalEdge.__alqasrEdgeState;
}

async function saveState(state: EdgeState): Promise<void> {
  state.version += 1;
  globalEdge.__alqasrEdgeState = state;
  const kv = await getKvBinding();
  if (kv) {
    await kv.put(KV_KEY, JSON.stringify(state)).catch(() => null);
  }
}

function toComparable(v: unknown): number | string | boolean | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.getTime();
  if (v instanceof EdgeDecimal) return Number(v);
  if (typeof v === "boolean" || typeof v === "number" || typeof v === "string") {
    return v;
  }
  return String(v);
}

function matchesCondition(
  rowVal: unknown,
  cond: unknown,
  row: Record<string, unknown>,
  state: EdgeState,
  table: TableKey
): boolean {
  if (cond === undefined) return true;
  if (cond === null || typeof cond !== "object" || cond instanceof Date || cond instanceof EdgeDecimal) {
    return toComparable(rowVal) === toComparable(cond);
  }

  const c = cond as Record<string, unknown>;
  const hasFilterOps =
    "in" in c ||
    "notIn" in c ||
    "not" in c ||
    "lt" in c ||
    "lte" in c ||
    "gt" in c ||
    "gte" in c ||
    "contains" in c ||
    "equals" in c;

  if (!hasFilterOps) {
    // Nested relation filter (e.g. staySession.booking = { bookingRef })
    const related = resolveRelationValue(table, row, c, state);
    if (!related || typeof related !== "object") return false;
    return matchesWhere(
      related as Record<string, unknown>,
      c,
      state,
      table
    );
  }

  const cmp = toComparable(rowVal);
  if ("equals" in c && cmp !== toComparable(c.equals)) return false;
  if ("in" in c && Array.isArray(c.in)) {
    const allowed = c.in.map(toComparable);
    if (!allowed.includes(cmp)) return false;
  }
  if ("notIn" in c && Array.isArray(c.notIn)) {
    const blocked = c.notIn.map(toComparable);
    if (blocked.includes(cmp)) return false;
  }
  if ("not" in c) {
    if (c.not === null && cmp === null) return false;
    if (c.not !== null && cmp === toComparable(c.not)) return false;
  }
  if ("lt" in c && !(cmp !== null && toComparable(c.lt) !== null && cmp < toComparable(c.lt)!)) {
    return false;
  }
  if ("lte" in c && !(cmp !== null && toComparable(c.lte) !== null && cmp <= toComparable(c.lte)!)) {
    return false;
  }
  if ("gt" in c && !(cmp !== null && toComparable(c.gt) !== null && cmp > toComparable(c.gt)!)) {
    return false;
  }
  if ("gte" in c && !(cmp !== null && toComparable(c.gte) !== null && cmp >= toComparable(c.gte)!)) {
    return false;
  }
  if ("contains" in c && typeof c.contains === "string") {
    const hay = String(rowVal ?? "");
    const needle = c.contains;
    const insensitive = c.mode === "insensitive";
    if (insensitive) {
      if (!hay.toLowerCase().includes(needle.toLowerCase())) return false;
    } else if (!hay.includes(needle)) {
      return false;
    }
  }
  return true;
}

function resolveRelationValue(
  _table: TableKey,
  row: Record<string, unknown>,
  _cond: Record<string, unknown>,
  state: EdgeState
): unknown {
  if ("bookingId" in row) {
    return state.bookings.find((b) => b.id === row.bookingId) ?? null;
  }
  if ("roomId" in row) {
    return state.rooms.find((r) => r.id === row.roomId) ?? null;
  }
  return null;
}

function matchesWhere(
  row: Record<string, unknown>,
  where: Record<string, unknown> | undefined,
  state: EdgeState,
  table: TableKey
): boolean {
  if (!where) return true;
  for (const [key, val] of Object.entries(where)) {
    if (val === undefined) continue;
    if (key === "OR" && Array.isArray(val)) {
      if (!val.some((sub) => matchesWhere(row, sub as Record<string, unknown>, state, table))) {
        return false;
      }
      continue;
    }
    if (key === "AND" && Array.isArray(val)) {
      if (!val.every((sub) => matchesWhere(row, sub as Record<string, unknown>, state, table))) {
        return false;
      }
      continue;
    }
    if (key === "booking" && typeof val === "object" && val !== null) {
      const b = state.bookings.find((x) => x.id === row.bookingId);
      if (!b || !matchesWhere(b, val as Record<string, unknown>, state, "bookings")) {
        return false;
      }
      continue;
    }
    if (key === "room" && typeof val === "object" && val !== null) {
      const r = state.rooms.find((x) => x.id === row.roomId);
      if (!r || !matchesWhere(r, val as Record<string, unknown>, state, "rooms")) {
        return false;
      }
      continue;
    }
    if (!matchesCondition(row[key], val, row, state, table)) {
      return false;
    }
  }
  return true;
}

function projectRow(
  table: TableKey,
  row: Record<string, unknown>,
  args: Record<string, unknown> | undefined,
  state: EdgeState
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...row };
  const include = args?.include as Record<string, unknown> | undefined;
  const select = args?.select as Record<string, unknown> | undefined;

  const hydrateRelations = (target: Record<string, unknown>, spec: Record<string, unknown>) => {
    for (const [relKey, relSpec] of Object.entries(spec)) {
      if (!relSpec) continue;
      if (relKey === "updatedBy") {
        const u = state.users.find((x) => x.id === row.updatedById) ?? null;
        target.updatedBy = u
          ? projectRow("users", u, typeof relSpec === "object" ? (relSpec as Record<string, unknown>) : undefined, state)
          : null;
      } else if (relKey === "actorUser") {
        const u = state.users.find((x) => x.id === row.actorUserId) ?? null;
        target.actorUser = u
          ? projectRow("users", u, typeof relSpec === "object" ? (relSpec as Record<string, unknown>) : undefined, state)
          : null;
      } else if (relKey === "roomType") {
        const rt = state.roomTypes.find((x) => x.id === row.roomTypeId) ?? null;
        target.roomType = rt
          ? projectRow("roomTypes", rt, typeof relSpec === "object" ? (relSpec as Record<string, unknown>) : undefined, state)
          : null;
      } else if (relKey === "assignedRoom") {
        const rm = state.rooms.find((x) => x.id === row.assignedRoomId) ?? null;
        target.assignedRoom = rm
          ? projectRow("rooms", rm, typeof relSpec === "object" ? (relSpec as Record<string, unknown>) : undefined, state)
          : null;
      } else if (relKey === "room") {
        const rm = state.rooms.find((x) => x.id === row.roomId) ?? null;
        target.room = rm
          ? projectRow("rooms", rm, typeof relSpec === "object" ? (relSpec as Record<string, unknown>) : undefined, state)
          : null;
      } else if (relKey === "booking") {
        const b = state.bookings.find((x) => x.id === row.bookingId) ?? null;
        target.booking = b
          ? projectRow("bookings", b, typeof relSpec === "object" ? (relSpec as Record<string, unknown>) : undefined, state)
          : null;
      } else if (relKey === "staySession") {
        const ss = state.staySessions.find((x) => x.id === row.staySessionId) ?? null;
        target.staySession = ss
          ? projectRow("staySessions", ss, typeof relSpec === "object" ? (relSpec as Record<string, unknown>) : undefined, state)
          : null;
      } else if (relKey === "category") {
        const cat = state.roomServiceCategories.find((x) => x.id === row.categoryId) ?? null;
        target.category = cat
          ? projectRow("roomServiceCategories", cat, typeof relSpec === "object" ? (relSpec as Record<string, unknown>) : undefined, state)
          : null;
      } else if (relKey === "items" && table === "roomServiceCategories") {
        const specObj = typeof relSpec === "object" ? (relSpec as Record<string, unknown>) : {};
        let list = state.roomServiceItems.filter(
          (i) => i.categoryId === row.id && matchesWhere(i, specObj.where as Record<string, unknown> | undefined, state, "roomServiceItems")
        );
        list = sortRows(list, specObj.orderBy);
        target.items = list.map((i) => projectRow("roomServiceItems", i, specObj, state));
      } else if (relKey === "items" && table === "roomServiceOrders") {
        target.items = state.roomServiceOrderItems
          .filter((i) => i.orderId === row.id)
          .map((i) => ({ ...i }));
      } else if (relKey === "_count" && typeof relSpec === "object") {
        const countSel = ((relSpec as Record<string, unknown>).select ?? {}) as Record<string, unknown>;
        const counts: Record<string, number> = {};
        for (const [ck, cv] of Object.entries(countSel)) {
          if (ck === "rooms" && table === "roomTypes") {
            const subWhere = typeof cv === "object" && cv ? ((cv as Record<string, unknown>).where as Record<string, unknown> | undefined) : undefined;
            counts.rooms = state.rooms.filter(
              (r) => r.roomTypeId === row.id && matchesWhere(r, subWhere, state, "rooms")
            ).length;
          } else if (ck === "bookings" && table === "roomTypes") {
            counts.bookings = state.bookings.filter((b) => b.roomTypeId === row.id).length;
          } else if (ck === "bookings" && table === "rooms") {
            counts.bookings = state.bookings.filter((b) => b.assignedRoomId === row.id).length;
          } else if (ck === "items" && table === "roomServiceCategories") {
            counts.items = state.roomServiceItems.filter((i) => i.categoryId === row.id).length;
          } else {
            counts[ck] = 0;
          }
        }
        target._count = counts;
      }
    }
  };

  if (select) {
    const picked: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(select)) {
      if (!v) continue;
      if (k in row) {
        picked[k] = row[k];
      }
    }
    hydrateRelations(picked, select);
    return picked;
  }

  if (include) {
    hydrateRelations(result, include);
  }
  return result;
}

function sortRows(
  rows: Array<Record<string, unknown>>,
  orderBy: unknown
): Array<Record<string, unknown>> {
  if (!orderBy) return rows;
  const specs = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const s of specs) {
      if (!s || typeof s !== "object") continue;
      for (const [field, dir] of Object.entries(s as Record<string, "asc" | "desc">)) {
        const va = toComparable(a[field]);
        const vb = toComparable(b[field]);
        if (va === vb) continue;
        if (va === null) return dir === "asc" ? -1 : 1;
        if (vb === null) return dir === "asc" ? 1 : -1;
        if (va < vb) return dir === "asc" ? -1 : 1;
        if (va > vb) return dir === "asc" ? 1 : -1;
      }
    }
    return 0;
  });
}

function normalizeCreateData(data: Record<string, unknown>): Record<string, unknown> {
  const now = new Date();
  const out: Record<string, unknown> = {
    id: typeof data.id === "string" ? data.id : crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
  if ("passwordHash" in data || "role" in data) {
    out.sessionVersion =
      typeof data.sessionVersion === "number" ? data.sessionVersion : 1;
    out.isActive =
      typeof data.isActive === "boolean" ? data.isActive : true;
  }
  for (const [k, v] of Object.entries(data)) {
    if (k === "actorUser" && v && typeof v === "object" && "connect" in v) {
      const connectObj = (v as { connect?: { id?: string } }).connect;
      out.actorUserId = connectObj?.id ?? null;
      continue;
    }
    if (k === "items") continue;
    if (v && typeof v === "object" && "toFixed" in v && "mul" in v) {
      out[k] = new EdgeDecimal(String(v));
    } else {
      out[k] = v;
    }
  }
  return out;
}

function applyUpdateData(
  row: Record<string, unknown>,
  data: Record<string, unknown>
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...row, updatedAt: new Date() };
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    if (v && typeof v === "object" && "increment" in v) {
      next[k] = Number(next[k] ?? 0) + Number((v as { increment: number }).increment);
      continue;
    }
    if (v && typeof v === "object" && "toFixed" in v && "mul" in v) {
      next[k] = new EdgeDecimal(String(v));
    } else {
      next[k] = v;
    }
  }
  return next;
}

function createModelDelegate(table: TableKey, txState?: EdgeState) {
  const getState = async () => txState ?? loadState();
  const persist = async (s: EdgeState) => {
    if (!txState) await saveState(s);
  };

  return {
    async findUnique(args?: Record<string, unknown>) {
      const state = await getState();
      const where = args?.where as Record<string, unknown> | undefined;
      const found = state[table].find((r) => matchesWhere(r, where, state, table));
      return found ? projectRow(table, found, args, state) : null;
    },
    async findFirst(args?: Record<string, unknown>) {
      const state = await getState();
      const where = args?.where as Record<string, unknown> | undefined;
      const list = sortRows(
        state[table].filter((r) => matchesWhere(r, where, state, table)),
        args?.orderBy
      );
      return list[0] ? projectRow(table, list[0], args, state) : null;
    },
    async findMany(args?: Record<string, unknown>) {
      const state = await getState();
      const where = args?.where as Record<string, unknown> | undefined;
      let list = sortRows(
        state[table].filter((r) => matchesWhere(r, where, state, table)),
        args?.orderBy
      );
      const skip = typeof args?.skip === "number" ? args.skip : 0;
      const take = typeof args?.take === "number" ? args.take : undefined;
      if (skip > 0 || take !== undefined) {
        list = list.slice(skip, take !== undefined ? skip + take : undefined);
      }
      return list.map((r) => projectRow(table, r, args, state));
    },
    async count(args?: Record<string, unknown>) {
      const state = await getState();
      const where = args?.where as Record<string, unknown> | undefined;
      return state[table].filter((r) => matchesWhere(r, where, state, table)).length;
    },
    async create(args: Record<string, unknown>) {
      const state = await getState();
      const data = (args.data ?? {}) as Record<string, unknown>;
      const created = normalizeCreateData(data);
      state[table].push(created);

      // Handle nested RoomServiceOrderItem creation
      if (
        table === "roomServiceOrders" &&
        data.items &&
        typeof data.items === "object" &&
        "create" in (data.items as Record<string, unknown>)
      ) {
        const itemsToCreate = (data.items as { create: Array<Record<string, unknown>> }).create;
        for (const item of itemsToCreate) {
          state.roomServiceOrderItems.push(
            normalizeCreateData({ ...item, orderId: created.id })
          );
        }
      }

      await persist(state);
      return projectRow(table, created, args, state);
    },
    async update(args: Record<string, unknown>) {
      const state = await getState();
      const where = args.where as Record<string, unknown> | undefined;
      const idx = state[table].findIndex((r) => matchesWhere(r, where, state, table));
      if (idx === -1) {
        throw new Error(`EdgeStore: record not found in ${table}`);
      }
      const updated = applyUpdateData(
        state[table][idx]!,
        (args.data ?? {}) as Record<string, unknown>
      );
      state[table][idx] = updated;
      await persist(state);
      return projectRow(table, updated, args, state);
    },
    async updateMany(args: Record<string, unknown>) {
      const state = await getState();
      const where = args.where as Record<string, unknown> | undefined;
      const data = (args.data ?? {}) as Record<string, unknown>;
      let count = 0;
      state[table] = state[table].map((r) => {
        if (matchesWhere(r, where, state, table)) {
          count += 1;
          return applyUpdateData(r, data);
        }
        return r;
      });
      await persist(state);
      return { count };
    },
    async upsert(args: Record<string, unknown>) {
      const state = await getState();
      const where = args.where as Record<string, unknown> | undefined;
      const idx = state[table].findIndex((r) => matchesWhere(r, where, state, table));
      if (idx !== -1) {
        const updated = applyUpdateData(
          state[table][idx]!,
          (args.update ?? {}) as Record<string, unknown>
        );
        state[table][idx] = updated;
        await persist(state);
        return projectRow(table, updated, args, state);
      }
      const created = normalizeCreateData(
        (args.create ?? {}) as Record<string, unknown>
      );
      state[table].push(created);
      await persist(state);
      return projectRow(table, created, args, state);
    },
    async delete(args: Record<string, unknown>) {
      const state = await getState();
      const where = args.where as Record<string, unknown> | undefined;
      const idx = state[table].findIndex((r) => matchesWhere(r, where, state, table));
      if (idx === -1) {
        throw new Error(`EdgeStore: record not found in ${table}`);
      }
      const [removed] = state[table].splice(idx, 1);
      await persist(state);
      return projectRow(table, removed!, args, state);
    },
  };
}

function buildClient(txState?: EdgeState) {
  return {
    hotelSettings: createModelDelegate("hotelSettings", txState),
    user: createModelDelegate("users", txState),
    featureFlag: createModelDelegate("featureFlags", txState),
    roomType: createModelDelegate("roomTypes", txState),
    room: createModelDelegate("rooms", txState),
    booking: createModelDelegate("bookings", txState),
    staySession: createModelDelegate("staySessions", txState),
    roomServiceCategory: createModelDelegate("roomServiceCategories", txState),
    roomServiceItem: createModelDelegate("roomServiceItems", txState),
    roomServiceOrder: createModelDelegate("roomServiceOrders", txState),
    roomServiceOrderItem: createModelDelegate("roomServiceOrderItems", txState),
    housekeepingRequest: createModelDelegate("housekeepingRequests", txState),
    auditLog: createModelDelegate("auditLogs", txState),
    async $queryRaw() {
      await loadState();
      return [{ "?column?": 1 }];
    },
    async $executeRaw() {
      return 0;
    },
    async $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      if (txState) {
        return fn(buildClient(txState));
      }
      const baseState = await loadState();
      const txClient = buildClient(baseState);
      const result = await fn(txClient);
      await saveState(baseState);
      return result;
    },
  };
}

export const edgePrisma = buildClient() as unknown as PrismaClient;

export async function getEdgeStateVersion(): Promise<number> {
  const s = await loadState();
  return s.version;
}
