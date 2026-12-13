import "dotenv/config";
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { createPrismaClient } from "../lib/db/prisma";
import {
  CORE_FEATURE_FLAG_KEYS,
  FEATURE_FLAG_DEFINITIONS,
} from "../lib/feature-flags/constants";
import { AUDIT_ACTIONS } from "../lib/security/audit";
import { encryptSecret, hashPassword } from "../lib/security/crypto";
import { createSignedStayToken } from "../lib/security/tokens";
import { resolveRoomImages } from "../lib/public/room-media";

const prisma = createPrismaClient();

function addDays(base: Date, days: number): Date {
  const d = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate())
  );
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

async function main() {
  console.log("Seeding Al-Qasr Royal Hotel Platform (Phase 1)...");

  // 1. Hotel Settings (Singleton)
  const encryptedWifi = encryptSecret("AlQasr@Royal2026!");
  await prisma.hotelSettings.upsert({
    where: { id: "default" },
    create: {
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
      primaryColor: "#0F172A",
      accentColor: "#C5A059",
      contactPhone: "+966115550100",
      contactEmail: "concierge@alqasr-hotel.sa",
      whatsappNumber: "+966505550100",
      checkInTime: "15:00",
      checkOutTime: "12:00",
      wifiSsid: "AlQasr-Royal-Guest-5G",
      wifiPasswordEncrypted: encryptedWifi,
      directoryInfo: {
        conciergeExtension: "100",
        roomServiceExtension: "200",
        housekeepingExtension: "300",
        spaHours: "09:00 - 23:00",
        breakfastHours: "06:30 - 10:30",
      },
    },
    update: {
      nameAr: "فندق القصر الملكي",
      nameEn: "Al-Qasr Royal Hotel",
      currency: "SAR",
      wifiSsid: "AlQasr-Royal-Guest-5G",
      wifiPasswordEncrypted: encryptedWifi,
    },
  });

  // 2. Staff Users (1 Platform Owner, 1 Hotel Owner, 1 Receptionist)
  const [platformHash, ownerHash, receptionHash] = await Promise.all([
    hashPassword("Platform@2026!"),
    hashPassword("Owner@2026!"),
    hashPassword("Reception@2026!"),
  ]);

  const platformOwner = await prisma.user.upsert({
    where: { email: "platform@alqasr-hotel.sa" },
    create: {
      fullName: "سلطان العتيبي — مالك المنصة",
      email: "platform@alqasr-hotel.sa",
      phone: "+966500000001",
      passwordHash: platformHash,
      role: "PLATFORM_OWNER",
      isActive: true,
    },
    update: {
      fullName: "سلطان العتيبي — مالك المنصة",
      passwordHash: platformHash,
      role: "PLATFORM_OWNER",
      isActive: true,
    },
  });

  const hotelOwner = await prisma.user.upsert({
    where: { email: "owner@alqasr-hotel.sa" },
    create: {
      fullName: "فهد آل سعود — مالك الفندق",
      email: "owner@alqasr-hotel.sa",
      phone: "+966500000002",
      passwordHash: ownerHash,
      role: "HOTEL_OWNER",
      isActive: true,
    },
    update: {
      fullName: "فهد آل سعود — مالك الفندق",
      passwordHash: ownerHash,
      role: "HOTEL_OWNER",
      isActive: true,
    },
  });

  const receptionist = await prisma.user.upsert({
    where: { email: "reception@alqasr-hotel.sa" },
    create: {
      fullName: "نورة القحطاني — موظفة الاستقبال",
      email: "reception@alqasr-hotel.sa",
      phone: "+966500000003",
      passwordHash: receptionHash,
      role: "RECEPTIONIST",
      isActive: true,
    },
    update: {
      fullName: "نورة القحطاني — موظفة الاستقبال",
      passwordHash: receptionHash,
      role: "RECEPTIONIST",
      isActive: true,
    },
  });

  // 3. All 8 Core Feature Flags
  for (const key of CORE_FEATURE_FLAG_KEYS) {
    const def = FEATURE_FLAG_DEFINITIONS[key];
    await prisma.featureFlag.upsert({
      where: { key },
      create: {
        key,
        isEnabled: def.defaultEnabled,
        descriptionAr: def.descriptionAr,
        descriptionEn: def.descriptionEn,
        updatedById: platformOwner.id,
      },
      update: {
        isEnabled: def.defaultEnabled,
        descriptionAr: def.descriptionAr,
        descriptionEn: def.descriptionEn,
        updatedById: platformOwner.id,
      },
    });
  }

  // 4. 6 Luxury Room Types + 12 Physical Rooms (101 - 304)
  const roomTypeDefs = [
    {
      slug: "deluxe-king",
      nameAr: "غرفة ديلوكس كينج",
      nameEn: "Deluxe King Room",
      descriptionAr: "غرفة فاخرة بسرير كينج وإطلالة على أفق الرياض.",
      descriptionEn: "Luxury king room featuring panoramic Riyadh skyline views.",
      basePrice: "850.00",
      maxAdults: 2,
      maxChildren: 1,
      sizeSqm: 42,
      bedType: "1 King Bed",
      viewType: "City Skyline",
      rooms: [
        { roomNumber: "101", floor: 1 },
        { roomNumber: "102", floor: 1 },
      ],
    },
    {
      slug: "premier-twin",
      nameAr: "غرفة بريميير توين",
      nameEn: "Premier Twin Room",
      descriptionAr: "غرفة أنيقة بسريرين منفصلين وتجهيزات عمل متكاملة.",
      descriptionEn: "Refined twin-bed room tailored for comfort and business stays.",
      basePrice: "920.00",
      maxAdults: 2,
      maxChildren: 2,
      sizeSqm: 46,
      bedType: "2 Queen Beds",
      viewType: "Garden Courtyard",
      rooms: [
        { roomNumber: "103", floor: 1 },
        { roomNumber: "104", floor: 1 },
      ],
    },
    {
      slug: "executive-club",
      nameAr: "غرفة النادي التنفيذي",
      nameEn: "Executive Club Room",
      descriptionAr: "تشمل دخولاً حصرياً لصالة رجال الأعمال وإفطاراً مجانياً.",
      descriptionEn: "Includes exclusive Executive Lounge access and breakfast.",
      basePrice: "1250.00",
      maxAdults: 2,
      maxChildren: 1,
      sizeSqm: 54,
      bedType: "1 King Bed",
      viewType: "King Fahd Boulevard",
      rooms: [
        { roomNumber: "201", floor: 2 },
        { roomNumber: "202", floor: 2 },
      ],
    },
    {
      slug: "diplomatic-suite",
      nameAr: "الجناح الدبلوماسي",
      nameEn: "Diplomatic Suite",
      descriptionAr: "جناح واسع بغرفة معيشة مستقلة وطاولة طعام خاصة.",
      descriptionEn: "Spacious suite with separate living salon and private dining area.",
      basePrice: "2100.00",
      maxAdults: 3,
      maxChildren: 2,
      sizeSqm: 85,
      bedType: "1 King Bed + Salon",
      viewType: "Panoramic City View",
      rooms: [
        { roomNumber: "203", floor: 2 },
        { roomNumber: "204", floor: 2 },
      ],
    },
    {
      slug: "royal-family-suite",
      nameAr: "الجناح العائلي الملكي",
      nameEn: "Royal Family Suite",
      descriptionAr: "جناح من غرفتي نوم متصلتين مثالي للعائلات الكبيرة.",
      descriptionEn: "Two-bedroom luxury suite designed for families seeking privacy.",
      basePrice: "2950.00",
      maxAdults: 4,
      maxChildren: 3,
      sizeSqm: 120,
      bedType: "1 King + 2 Twin Beds",
      viewType: "Pool & Skyline",
      rooms: [
        { roomNumber: "301", floor: 3 },
        { roomNumber: "302", floor: 3 },
      ],
    },
    {
      slug: "al-qasr-penthouse",
      nameAr: "بنتهاوس القصر الملكي",
      nameEn: "Al-Qasr Royal Penthouse",
      descriptionAr: "قمة الفخامة مع تراس خاص وخدمة كبير الخدم على مدار الساعة.",
      descriptionEn: "Signature penthouse featuring private terrace and 24/7 butler service.",
      basePrice: "5200.00",
      maxAdults: 4,
      maxChildren: 2,
      sizeSqm: 210,
      bedType: "2 King Beds + Terrace",
      viewType: "360° Riyadh Skyline",
      rooms: [
        { roomNumber: "303", floor: 3 },
        { roomNumber: "304", floor: 3 },
      ],
    },
  ];

  const roomTypeMap = new Map<string, string>();
  const roomMap = new Map<string, string>();

  for (let i = 0; i < roomTypeDefs.length; i++) {
    const def = roomTypeDefs[i]!;
    const rt = await prisma.roomType.upsert({
      where: { slug: def.slug },
      create: {
        slug: def.slug,
        nameAr: def.nameAr,
        nameEn: def.nameEn,
        descriptionAr: def.descriptionAr,
        descriptionEn: def.descriptionEn,
        basePrice: new Prisma.Decimal(def.basePrice),
        maxAdults: def.maxAdults,
        maxChildren: def.maxChildren,
        sizeSqm: def.sizeSqm,
        bedType: def.bedType,
        viewType: def.viewType,
        amenities: [
          "wifi_high_speed",
          "smart_tv",
          "espresso_machine",
          "rain_shower",
          "safe_box",
        ],
        images: resolveRoomImages(def.slug, []),
        cancellationPolicyAr: "إلغاء مجاني قبل 24 ساعة من موعد الوصول.",
        cancellationPolicyEn: "Free cancellation up to 24 hours prior to check-in.",
        isActive: true,
        sortOrder: i + 1,
      },
      update: {
        nameAr: def.nameAr,
        nameEn: def.nameEn,
        basePrice: new Prisma.Decimal(def.basePrice),
        images: resolveRoomImages(def.slug, []),
        sortOrder: i + 1,
      },
    });
    roomTypeMap.set(def.slug, rt.id);

    for (const r of def.rooms) {
      const room = await prisma.room.upsert({
        where: { roomNumber: r.roomNumber },
        create: {
          roomNumber: r.roomNumber,
          roomTypeId: rt.id,
          floor: r.floor,
          status: r.roomNumber === "201" ? "OCCUPIED" : "AVAILABLE",
        },
        update: {
          roomTypeId: rt.id,
          floor: r.floor,
          status: r.roomNumber === "201" ? "OCCUPIED" : "AVAILABLE",
        },
      });
      roomMap.set(r.roomNumber, room.id);
    }
  }

  // 5. Room Service Menu (3 Categories, 10 Bilingual Items)
  const categoriesData = [
    {
      slug: "breakfast-bakery",
      nameAr: "الإفطار والمخبوزات",
      nameEn: "Breakfast & Bakery",
      descriptionAr: "إفطار طازج يُقدّم في غرفتك.",
      descriptionEn: "Freshly prepared breakfast delivered to your suite.",
      sortOrder: 1,
      items: [
        {
          nameAr: "إفطار القصر العربي الملكي",
          nameEn: "Al-Qasr Royal Arabic Breakfast",
          descriptionAr: "شكشوكة، لبنة بالزعتر، أجبان، زيتون، وعسل سدر مع خبز التنور.",
          descriptionEn: "Shakshuka, zaatar labneh, artisanal cheeses, Sidr honey & warm bread.",
          price: "115.00",
        },
        {
          nameAr: "إفطار كونتيننتال كلاسيك",
          nameEn: "Classic Continental Breakfast",
          descriptionAr: "كرواسون فرنسي، مربى موسمية، فواكه طازجة، وقهوة مختصة.",
          descriptionEn: "French croissants, seasonal preserves, fresh fruit & specialty coffee.",
          price: "95.00",
        },
        {
          nameAr: "بانكيك التوت وشراب القيقب",
          nameEn: "Wild Berry & Maple Pancakes",
          descriptionAr: "بانكيك محمر يقدم مع التوت الطازج وكريمة الفانيليا.",
          descriptionEn: "Fluffy buttermilk pancakes with fresh berries and vanilla cream.",
          price: "70.00",
        },
      ],
    },
    {
      slug: "main-courses",
      nameAr: "الأطباق الرئيسية",
      nameEn: "Main Courses",
      descriptionAr: "أطباق عالمية وسعودية فاخرة طوال اليوم.",
      descriptionEn: "All-day Saudi & international signature dining.",
      sortOrder: 2,
      items: [
        {
          nameAr: "كبسة لحم نعيمي بالزعفران",
          nameEn: "Saffron Naimi Lamb Kabsa",
          descriptionAr: "لحم نعيمي مطهو ببطء مع أرز بسمتي بالزعفران وصلصة الدقوس.",
          descriptionEn: "Slow-braised lamb served over saffron basmati rice & spiced daqoos.",
          price: "165.00",
        },
        {
          nameAr: "ستيك ريب آي مشوي (واغيو)",
          nameEn: "Grilled Wagyu Ribeye Steak",
          descriptionAr: "يقدم مع هريس البطاطس بالكمأة وخضار مشوية.",
          descriptionEn: "Served with truffle mashed potatoes and charred seasonal vegetables.",
          price: "245.00",
        },
        {
          nameAr: "كلوب ساندويتش القصر",
          nameEn: "Al-Qasr Signature Club Sandwich",
          descriptionAr: "دجاج مشوي، لحم مقدد بقري، بيض، خس، وبطاطس مقرمشة.",
          descriptionEn: "Grilled chicken, beef bacon, egg, crisp lettuce & golden fries.",
          price: "85.00",
        },
        {
          nameAr: "سلمون مشوي بصلصة الليمون والأعشاب",
          nameEn: "Herb-Crusted Grilled Salmon",
          descriptionAr: "فيليه سلمون أطلسي مع كينوا بالليمون وهليون مشوي.",
          descriptionEn: "Atlantic salmon fillet with citrus quinoa and grilled asparagus.",
          price: "155.00",
        },
      ],
    },
    {
      slug: "beverages-desserts",
      nameAr: "المشروبات والحلويات",
      nameEn: "Beverages & Desserts",
      descriptionAr: "قهوة سعودية أصيلة، عصائر طازجة، وحلويات فاخرة.",
      descriptionEn: "Authentic Saudi coffee, fresh juices, and fine desserts.",
      sortOrder: 3,
      items: [
        {
          nameAr: "دلة قهوة سعودية مع تمر خلاص",
          nameEn: "Saudi Coffee Dallah & Khalas Dates",
          descriptionAr: "قهوة سعودية بالهيل والزعفران تقدم مع تمور الأحساء الفاخرة.",
          descriptionEn: "Cardamom & saffron Saudi coffee served with premium Khalas dates.",
          price: "65.00",
        },
        {
          nameAr: "عصير برتقال ورمان طازج",
          nameEn: "Fresh Pomegranate & Orange Juice",
          descriptionAr: "معصور طازجاً عند الطلب بدون سكر مضاف.",
          descriptionEn: "Cold-pressed to order with zero added sugar.",
          price: "42.00",
        },
        {
          nameAr: "كعكة التمر الدافئة بصوص الكراميل",
          nameEn: "Warm Sticky Date Pudding",
          descriptionAr: "تقدم مع آيس كريم الفانيليا المدغشقري.",
          descriptionEn: "Served warm with salted caramel sauce & Madagascar vanilla gelato.",
          price: "68.00",
        },
      ],
    },
  ];

  const menuItemIds: string[] = [];

  for (const cat of categoriesData) {
    const category = await prisma.roomServiceCategory.upsert({
      where: { slug: cat.slug },
      create: {
        slug: cat.slug,
        nameAr: cat.nameAr,
        nameEn: cat.nameEn,
        descriptionAr: cat.descriptionAr,
        descriptionEn: cat.descriptionEn,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      update: {
        nameAr: cat.nameAr,
        nameEn: cat.nameEn,
        sortOrder: cat.sortOrder,
      },
    });

    for (let idx = 0; idx < cat.items.length; idx++) {
      const item = cat.items[idx]!;
      const existing = await prisma.roomServiceItem.findFirst({
        where: { categoryId: category.id, nameEn: item.nameEn },
      });

      const saved = existing
        ? await prisma.roomServiceItem.update({
            where: { id: existing.id },
            data: {
              nameAr: item.nameAr,
              descriptionAr: item.descriptionAr,
              descriptionEn: item.descriptionEn,
              price: new Prisma.Decimal(item.price),
              isAvailable: true,
              sortOrder: idx + 1,
            },
          })
        : await prisma.roomServiceItem.create({
            data: {
              categoryId: category.id,
              nameAr: item.nameAr,
              nameEn: item.nameEn,
              descriptionAr: item.descriptionAr,
              descriptionEn: item.descriptionEn,
              price: new Prisma.Decimal(item.price),
              isAvailable: true,
              sortOrder: idx + 1,
            },
          });
      menuItemIds.push(saved.id);
    }
  }

  // 6. 4 Sample Bookings covering all states (UNPAID, PAID_ONLINE, CHECKED_IN + PIN, CHECKED_OUT)
  const today = new Date();
  const deluxeId = roomTypeMap.get("deluxe-king")!;
  const premierId = roomTypeMap.get("premier-twin")!;
  const execId = roomTypeMap.get("executive-club")!;
  const room101Id = roomMap.get("101")!;
  const room201Id = roomMap.get("201")!;

  // Booking 1: PENDING + UNPAID
  await prisma.booking.upsert({
    where: { bookingRef: "QSR-2026-1001" },
    create: {
      bookingRef: "QSR-2026-1001",
      roomTypeId: premierId,
      guestFullName: "خالد عبدالله الدوسري",
      guestPhone: "+966551112233",
      guestEmail: "khalid.dosari@example.sa",
      checkInDate: addDays(today, 3),
      checkOutDate: addDays(today, 5),
      adults: 2,
      children: 1,
      specialRequests: "غرفة هادئة في طابق مرتفع إن أمكن.",
      totalAmount: new Prisma.Decimal("1840.00"),
      bookingStatus: "PENDING",
      paymentStatus: "UNPAID",
    },
    update: {},
  });

  // Booking 2: CONFIRMED + PAID_ONLINE
  await prisma.booking.upsert({
    where: { bookingRef: "QSR-2026-1002" },
    create: {
      bookingRef: "QSR-2026-1002",
      roomTypeId: deluxeId,
      guestFullName: "Sarah Elizabeth Al-Mansoor",
      guestPhone: "+966552223344",
      guestEmail: "sarah.mansoor@example.com",
      checkInDate: addDays(today, 1),
      checkOutDate: addDays(today, 4),
      adults: 2,
      children: 0,
      specialRequests: "Late airport arrival around 22:00.",
      totalAmount: new Prisma.Decimal("2550.00"),
      bookingStatus: "CONFIRMED",
      paymentStatus: "PAID_ONLINE",
      paymentMethod: "ONLINE_CARD",
      paymentReference: "PAY-ONLINE-20261213-A1",
      paidAt: new Date(),
    },
    update: {},
  });

  // Booking 3: CHECKED_IN + PAID_AT_RECEPTION + Room 201 + Active StaySession (PIN: 482910)
  const checkedInBooking = await prisma.booking.upsert({
    where: { bookingRef: "QSR-2026-1003" },
    create: {
      bookingRef: "QSR-2026-1003",
      roomTypeId: execId,
      assignedRoomId: room201Id,
      guestFullName: "طارق بن محمد الحربي",
      guestPhone: "+966553334455",
      guestEmail: "tariq.harbi@example.sa",
      checkInDate: addDays(today, -1),
      checkOutDate: addDays(today, 2),
      adults: 2,
      children: 0,
      specialRequests: "وسائد إضافية وقهوة سعودية عند الوصول.",
      totalAmount: new Prisma.Decimal("3750.00"),
      bookingStatus: "CHECKED_IN",
      paymentStatus: "PAID_AT_RECEPTION",
      paymentMethod: "MADA",
      paymentReference: "MADA-REC-88412",
      paidAt: addDays(today, -1),
      processedByUserId: receptionist.id,
    },
    update: {
      assignedRoomId: room201Id,
      bookingStatus: "CHECKED_IN",
    },
  });

  // Booking 4: CHECKED_OUT + PAID_ONLINE + Room 101
  const checkedOutBooking = await prisma.booking.upsert({
    where: { bookingRef: "QSR-2026-1004" },
    create: {
      bookingRef: "QSR-2026-1004",
      roomTypeId: deluxeId,
      assignedRoomId: room101Id,
      guestFullName: "Omar Hassan Al-Zahrani",
      guestPhone: "+966554445566",
      guestEmail: "omar.zahrani@example.sa",
      checkInDate: addDays(today, -5),
      checkOutDate: addDays(today, -2),
      adults: 1,
      children: 0,
      totalAmount: new Prisma.Decimal("2550.00"),
      bookingStatus: "CHECKED_OUT",
      paymentStatus: "PAID_ONLINE",
      paymentMethod: "APPLE_PAY",
      paymentReference: "APAY-20261208-Z9",
      paidAt: addDays(today, -5),
      processedByUserId: receptionist.id,
    },
    update: {},
  });

  // Active StaySession for Room 201 (Test PIN: 482910)
  let activeSession = await prisma.staySession.findFirst({
    where: { bookingId: checkedInBooking.id, isActive: true, revokedAt: null },
  });

  if (!activeSession) {
    const staySessionId = crypto.randomUUID();
    const expiresAt = addDays(today, 3);
    const pinHash = await hashPassword("482910");
    const { tokenHash } = createSignedStayToken({
      staySessionId,
      roomId: room201Id,
      roomNumber: "201",
      expiresAt,
    });

    activeSession = await prisma.staySession.create({
      data: {
        id: staySessionId,
        bookingId: checkedInBooking.id,
        roomId: room201Id,
        accessPinHash: pinHash,
        signedTokenHash: tokenHash,
        isActive: true,
        expiresAt,
      },
    });
  }

  // Revoked historical StaySession for Checked-Out Booking 4
  const existingRevokedSession = await prisma.staySession.findFirst({
    where: { bookingId: checkedOutBooking.id },
  });
  if (!existingRevokedSession) {
    const histId = crypto.randomUUID();
    const histExpires = addDays(today, -2);
    const pinHash = await hashPassword("119900");
    const { tokenHash } = createSignedStayToken({
      staySessionId: histId,
      roomId: room101Id,
      roomNumber: "101",
      expiresAt: histExpires,
    });

    await prisma.staySession.create({
      data: {
        id: histId,
        bookingId: checkedOutBooking.id,
        roomId: room101Id,
        accessPinHash: pinHash,
        signedTokenHash: tokenHash,
        isActive: false,
        expiresAt: histExpires,
        revokedAt: addDays(today, -2),
      },
    });
  }

  // Sample Room Service Order & Housekeeping Request for active session
  if (menuItemIds[0] && menuItemIds[7]) {
    const existingOrder = await prisma.roomServiceOrder.findUnique({
      where: { orderNumber: "ORD-20261213-0001" },
    });
    if (!existingOrder) {
      await prisma.roomServiceOrder.create({
        data: {
          orderNumber: "ORD-20261213-0001",
          staySessionId: activeSession.id,
          roomId: room201Id,
          status: "PREPARING",
          notes: "يرجى التقديم خلال 25 دقيقة.",
          totalAmount: new Prisma.Decimal("180.00"),
          handledByUserId: receptionist.id,
          items: {
            create: [
              {
                menuItemId: menuItemIds[0],
                itemNameAr: "إفطار القصر العربي الملكي",
                itemNameEn: "Al-Qasr Royal Arabic Breakfast",
                unitPrice: new Prisma.Decimal("115.00"),
                quantity: 1,
                lineTotal: new Prisma.Decimal("115.00"),
              },
              {
                menuItemId: menuItemIds[7],
                itemNameAr: "دلة قهوة سعودية مع تمر خلاص",
                itemNameEn: "Saudi Coffee Dallah & Khalas Dates",
                unitPrice: new Prisma.Decimal("65.00"),
                quantity: 1,
                lineTotal: new Prisma.Decimal("65.00"),
              },
            ],
          },
        },
      });
    }
  }

  const existingHk = await prisma.housekeepingRequest.findFirst({
    where: { staySessionId: activeSession.id },
  });
  if (!existingHk) {
    await prisma.housekeepingRequest.create({
      data: {
        staySessionId: activeSession.id,
        roomId: room201Id,
        requestType: "TOWELS",
        notes: "Extra bath towels requested for evening.",
        status: "PENDING",
      },
    });
  }

  // 7. Initial Append-Only Audit Log Entry (insert only if absent; never update/delete)
  const existingSeedAudit = await prisma.auditLog.findFirst({
    where: { actionType: AUDIT_ACTIONS.SEED_COMPLETED },
  });
  if (!existingSeedAudit) {
    await prisma.auditLog.create({
      data: {
        actorUserId: platformOwner.id,
        actorRole: platformOwner.role,
        actionType: AUDIT_ACTIONS.SEED_COMPLETED,
        targetEntity: "system",
        targetId: "phase1",
        metadata: {
          hotelNameEn: "Al-Qasr Royal Hotel",
          seededUsers: 3,
          seededFeatureFlags: CORE_FEATURE_FLAG_KEYS.length,
          seededRoomTypes: 6,
          seededRooms: 12,
          seededBookings: 4,
          actorIds: {
            platformOwner: platformOwner.id,
            hotelOwner: hotelOwner.id,
            receptionist: receptionist.id,
          },
        },
      },
    });
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
