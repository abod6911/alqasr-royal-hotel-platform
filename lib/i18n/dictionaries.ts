import type { Locale } from "./config";

export interface Phase1Dictionary {
  hotelName: string;
  hotelLocation: string;
  phase1Badge: string;
  phase1Title: string;
  phase1Subtitle: string;
  navLogin: string;
  navHealth: string;
  navReception: string;
  navOwner: string;
  navAdmin: string;
  navSampleRoom: string;
  loginTitle: string;
  loginSubtitle: string;
  emailLabel: string;
  passwordLabel: string;
  signInButton: string;
  signingInButton: string;
  signOutButton: string;
  maintenanceTitle: string;
  maintenanceBody: string;
  roomGateTitle: string;
  roomGateSubtitle: string;
  roomPinLabel: string;
  roomPinButton: string;
  verifyingPinButton: string;
  activeSessionBadge: string;
  featureFlagsTitle: string;
  auditLogsTitle: string;
  statusEnabled: string;
  statusDisabled: string;
}

export interface PublicBookingDictionary {
  navSuites: string;
  navFindBooking: string;
  navBookNow: string;
  heroEyebrow: string;
  heroTitle: string;
  heroTagline: string;
  searchCheckIn: string;
  searchCheckOut: string;
  searchAdults: string;
  searchChildren: string;
  searchSubmit: string;
  searchInvalidDates: string;
  highlightsEyebrow: string;
  highlightsTitle: string;
  highlight1Title: string;
  highlight1Body: string;
  highlight2Title: string;
  highlight2Body: string;
  highlight3Title: string;
  highlight3Body: string;
  featuredEyebrow: string;
  featuredTitle: string;
  featuredSubtitle: string;
  viewAllSuites: string;
  exploreSuite: string;
  reserveSuite: string;
  perNight: string;
  sqmUnit: string;
  upToGuests: string;
  adultsLabel: string;
  childrenLabel: string;
  roomsLeft: string;
  soldOut: string;
  availableBadge: string;
  roomsPageTitle: string;
  roomsPageSubtitle: string;
  noRoomsFitOccupancy: string;
  backToSuites: string;
  roomSpecsTitle: string;
  amenitiesTitle: string;
  cancellationTitle: string;
  sizeLabel: string;
  bedLabel: string;
  viewLabel: string;
  occupancyLabel: string;
  galleryPhotosCount: string;
  stickyPriceTitle: string;
  nightlyRateLabel: string;
  nightsCountLabel: string;
  roomSubtotalLabel: string;
  promoDiscountLabel: string;
  municipalityFeeLabel: string;
  vatLabel: string;
  totalAmountLabel: string;
  taxesIncludedNote: string;
  proceedToCheckout: string;
  checkingAvailability: string;
  unavailableForDates: string;
  checkoutTitle: string;
  checkoutSubtitle: string;
  step1Title: string;
  step2Title: string;
  step3Title: string;
  continueStep: string;
  backStep: string;
  promoPlaceholder: string;
  applyPromo: string;
  removePromo: string;
  promoApplied: string;
  promoInvalid: string;
  guestFullNameLabel: string;
  guestFullNamePlaceholder: string;
  guestPhoneLabel: string;
  guestEmailLabel: string;
  arrivalTimeLabel: string;
  arrivalTimePlaceholder: string;
  specialRequestsLabel: string;
  specialRequestsPlaceholder: string;
  paymentChoiceTitle: string;
  payOnlineTitle: string;
  payOnlineDesc: string;
  payReceptionTitle: string;
  payReceptionDesc: string;
  onlineDisabledNotice: string;
  selectOnlineMethod: string;
  completeBookingBtn: string;
  creatingBookingBtn: string;
  sandboxPaymentTitle: string;
  sandboxPaymentBody: string;
  sandboxConfirmBtn: string;
  sandboxProcessingBtn: string;
  receiptTitle: string;
  receiptSubtitle: string;
  bookingRefLabel: string;
  copyRefBtn: string;
  copiedRefBtn: string;
  printReceiptBtn: string;
  paymentStatusLabel: string;
  bookingStatusLabel: string;
  badgePaidOnline: string;
  badgePaidReception: string;
  badgeUnpaidReception: string;
  badgeRefunded: string;
  badgePending: string;
  badgeConfirmed: string;
  badgeCheckedIn: string;
  badgeCheckedOut: string;
  badgeCancelled: string;
  verifyGateTitle: string;
  verifyGateSubtitle: string;
  verifyInputLabel: string;
  verifyInputPlaceholder: string;
  verifySubmitBtn: string;
  findBookingTitle: string;
  findBookingSubtitle: string;
  bookingRefInputLabel: string;
  footerContactTitle: string;
  footerHoursTitle: string;
  footerCheckIn: string;
  footerCheckOut: string;
  footerStaffAccess: string;
  footerRights: string;
  maintenanceStaffHint: string;
  errNameShort: string;
  errPhoneInvalid: string;
  errEmailInvalid: string;
  amenityLabels: Record<string, string>;
}

export interface Phase3Dictionary {
  recNavBookings: string;
  recNavRequests: string;
  recLiveConnected: string;
  recSearchPlaceholder: string;
  recFilterAll: string;
  recFilterArrivals: string;
  recFilterUnpaid: string;
  recFilterPaid: string;
  recFilterCheckedIn: string;
  recKpiArrivals: string;
  recKpiUnpaid: string;
  recKpiCheckedIn: string;
  recKpiAvailRooms: string;
  recColRef: string;
  recColGuest: string;
  recColSuiteDates: string;
  recColStatus: string;
  recColTotal: string;
  recColAction: string;
  recOpenDrawer: string;
  recBadgeBookedUnpaid: string;
  recBadgePaidOnline: string;
  recBadgePaidReception: string;
  recBadgeCheckedIn: string;
  recBadgeCheckedOut: string;
  recBadgeCancelled: string;
  recDrawerTitle: string;
  recCollectPaymentTitle: string;
  recMethodCash: string;
  recMethodPos: string;
  recReceiptRefPlaceholder: string;
  recConfirmPaidBtn: string;
  recCheckInTitle: string;
  recSelectRoomLabel: string;
  recNeedsCleaningTag: string;
  recMarkCleanBtn: string;
  recCheckInBtn: string;
  recCheckOutBtn: string;
  recCheckOutWarning: string;
  recWelcomeSlipTitle: string;
  recWelcomeSlipSubtitle: string;
  recPinCodeLabel: string;
  recCopyPin: string;
  recCopyQrUrl: string;
  recPrintSlip: string;
  recQueueTitle: string;
  recQueueSubtitle: string;
  recOrdersTab: string;
  recHousekeepingTab: string;
  recMuteAlerts: string;
  recEnableAlerts: string;
  recNoRequests: string;
  recRoomBadge: string;
  roomInactiveTitle: string;
  roomInactiveBody: string;
  roomInvalidTokenError: string;
  roomWelcomePrefix: string;
  roomCallReception: string;
  roomWifiTitle: string;
  roomWifiSsid: string;
  roomWifiPass: string;
  roomWifiCopy: string;
  roomWifiCopied: string;
  roomWifiShow: string;
  roomWifiHide: string;
  roomWifiScanHint: string;
  roomDirectoryTitle: string;
  roomBreakfastHours: string;
  roomSpaHours: string;
  roomExtensions: string;
  roomServiceTitle: string;
  roomServiceEmptyCart: string;
  roomCartTitle: string;
  roomCartItemsCount: string;
  roomCartNotesPlaceholder: string;
  roomSubmitOrderBtn: string;
  roomSubmittingOrderBtn: string;
  roomActiveOrdersTitle: string;
  roomHousekeepingTitle: string;
  roomHousekeepingNotesPlaceholder: string;
  roomHkCleaning: string;
  roomHkTowels: string;
  roomHkAmenities: string;
  roomHkMaintenance: string;
  roomHkSubmitBtn: string;
  roomActiveHkTitle: string;
  roomSessionRevokedNotice: string;
  orderStatusLabels: Record<string, string>;
  hkStatusLabels: Record<string, string>;
}

export interface Phase4Dictionary {
  adminNavControl: string;
  adminNavAudit: string;
  adminFlagsSubtitle: string;
  adminLastModified: string;
  adminBrandingTitle: string;
  adminBrandingSubtitle: string;
  adminSaveBranding: string;
  adminOwnersTitle: string;
  adminOwnersSubtitle: string;
  adminAddOwner: string;
  adminResetPassword: string;
  adminSuspend: string;
  adminReactivate: string;
  adminAuditTitle: string;
  adminAuditSubtitle: string;
  adminAuditSearchPlaceholder: string;
  ownerNavOverview: string;
  ownerNavRooms: string;
  ownerNavServices: string;
  ownerNavStaff: string;
  ownerRangeToday: string;
  ownerRange7d: string;
  ownerRange30d: string;
  ownerRangeCustom: string;
  ownerKpiOccupancy: string;
  ownerKpiTotalRevenue: string;
  ownerKpiRoomService: string;
  ownerKpiPendingUnpaid: string;
  ownerRevenueSplitTitle: string;
  ownerDailyTrendTitle: string;
  ownerTopSuitesTitle: string;
  ownerRoomTypesTitle: string;
  ownerPhysicalRoomsTitle: string;
  ownerAddRoomType: string;
  ownerAddRoom: string;
  ownerServicesMenuTitle: string;
  ownerWifiDirectoryTitle: string;
  ownerManagedByAdminBadge: string;
  ownerStaffTitle: string;
  ownerStaffSubtitle: string;
  ownerAddReceptionist: string;
  ownerSaveBtn: string;
  ownerSavedMsg: string;
  ownerActiveBadge: string;
  ownerSuspendedBadge: string;
}

export type AppDictionary = Phase1Dictionary &
  PublicBookingDictionary &
  Phase3Dictionary &
  Phase4Dictionary;

const DICTIONARIES: Record<Locale, AppDictionary> = {
  ar: {
    // Phase 1 keys (preserved intact)
    hotelName: "فندق القصر الملكي",
    hotelLocation: "الرياض، المملكة العربية السعودية",
    phase1Badge: "المرحلة الأولى — البنية التحتية والأمان",
    phase1Title: "منصة الحجز المباشر وتجربة الضيف الذكية",
    phase1Subtitle:
      "تم تأسيس قاعدة البيانات، نظام الصلاحيات (RBAC)، محرك الميزات، وجلسات الحماية بنجاح. الواجهات الكاملة ستُبنى في المراحل القادمة.",
    navLogin: "تسجيل دخول الموظفين",
    navHealth: "فحص صحة النظام (/api/health)",
    navReception: "بوابة الاستقبال",
    navOwner: "بوابة المالك",
    navAdmin: "بوابة مالك المنصة",
    navSampleRoom: "بوابة الغرفة 201 (PIN: 482910)",
    loginTitle: "تسجيل دخول طاقم الفندق",
    loginSubtitle: "وصول آمن محمي بجلسات HTTP-Only والتحقق من الصلاحيات",
    emailLabel: "البريد الإلكتروني",
    passwordLabel: "كلمة المرور",
    signInButton: "تسجيل الدخول",
    signingInButton: "جارٍ التحقق...",
    signOutButton: "تسجيل الخروج",
    maintenanceTitle: "المنصة في وضع الصيانة المجدولة",
    maintenanceBody:
      "نقوم حالياً بتحديث أنظمتنا لنرتقي بتجربة ضيافتكم. يرجى العودة بعد قليل أو التواصل مباشرة مع مكتب الاستقبال.",
    roomGateTitle: "بوابة الغرفة الذكية",
    roomGateSubtitle: "أدخل رمز الدخول (PIN) الخاص بإقامتك للوصول إلى خدمات الغرفة",
    roomPinLabel: "رمز الدخول (6 أرقام)",
    roomPinButton: "فتح بوابة الغرفة",
    verifyingPinButton: "جارٍ التحقق من الرمز...",
    activeSessionBadge: "جلسة إقامة نشطة",
    featureFlagsTitle: "محرك التحكم بالميزات (Feature Flags)",
    auditLogsTitle: "سجل التدقيق الأمني غير القابل للتعديل",
    statusEnabled: "مُفعّل",
    statusDisabled: "معطّل",

    // Phase 2 Public Booking keys
    navSuites: "الأجنحة والغرف",
    navFindBooking: "إدارة الحجز",
    navBookNow: "احجز إقامتك",
    heroEyebrow: "حي العليا • الرياض",
    heroTitle: "فخامة الضيافة السعودية في أهدأ صورها",
    heroTagline:
      "احجز إقامتك مباشرةً في فندق القصر الملكي بأفضل سعر مضمون وتأكيد فوري ومرونة استثنائية.",
    searchCheckIn: "تاريخ الوصول",
    searchCheckOut: "تاريخ المغادرة",
    searchAdults: "البالغون",
    searchChildren: "الأطفال",
    searchSubmit: "بحث عن التوافر",
    searchInvalidDates: "يجب أن يكون تاريخ المغادرة بعد تاريخ الوصول.",
    highlightsEyebrow: "مزايا الحجز المباشر",
    highlightsTitle: "مصمم لراحة الضيف منذ اللحظة الأولى",
    highlight1Title: "موقع استراتيجي في قلب الرياض",
    highlight1Body:
      "على طريق الملك فهد في حي العليا، دقائق من المراكز المالية والمعالم الثقافية.",
    highlight2Title: "أفضل سعر مباشر بدون وسطاء",
    highlight2Body:
      "أسعار شفافة تشمل الضرائب من البداية مع أولوية ترقية الغرفة وتسجيل الوصول المبكر عند التوافر.",
    highlight3Title: "تجربة إقامة رقمية ذكية",
    highlight3Body:
      "دخول سلس وخدمة غرف وتدبير منزلي متكاملة طوال فترة إقامتك.",
    featuredEyebrow: "مجموعة الإقامة",
    featuredTitle: "الأجنحة والغرف المختارة",
    featuredSubtitle:
      "توازن متقن بين الهدوء المعماري والرحابة الفاخرة بإطلالات بانورامية على الرياض.",
    viewAllSuites: "استعراض جميع الأجنحة",
    exploreSuite: "تفاصيل الجناح",
    reserveSuite: "احجز الآن",
    perNight: "لليلة",
    sqmUnit: "م²",
    upToGuests: "يتسع حتى",
    adultsLabel: "بالغين",
    childrenLabel: "أطفال",
    roomsLeft: "متبقي {count} وحدات",
    soldOut: "مكتمل للتواريخ المختارة",
    availableBadge: "متاح للحجز",
    roomsPageTitle: "الأجنحة والغرف المتاحة",
    roomsPageSubtitle:
      "يتم تحديث التوافر لحظياً مباشرةً من قاعدة بيانات الفندق للتواريخ المحددة.",
    noRoomsFitOccupancy:
      "تتجاوز السعة المطلوبة سعة هذه الفئة؛ يمكنك اختيار جناح أكبر أو تقسيم الحجز.",
    backToSuites: "العودة إلى الأجنحة والغرف",
    roomSpecsTitle: "مواصفات الإقامة",
    amenitiesTitle: "المزايا والخدمات المشمولة",
    cancellationTitle: "سياسة الإلغاء",
    sizeLabel: "المساحة",
    bedLabel: "الأسرّة",
    viewLabel: "الإطلالة",
    occupancyLabel: "السعة القصوى",
    galleryPhotosCount: "صورة",
    stickyPriceTitle: "ملخص السعر الشفاف",
    nightlyRateLabel: "سعر الليلة",
    nightsCountLabel: "عدد الليالي",
    roomSubtotalLabel: "المجموع الأساسي للغرفة",
    promoDiscountLabel: "خصم الرمز الترويجي",
    municipalityFeeLabel: "رسوم البلدية (5%)",
    vatLabel: "ضريبة القيمة المضافة (15%)",
    totalAmountLabel: "الإجمالي النهائي المستحق",
    taxesIncludedNote: "السعر نهائي ومحسوب بدقة شاملة الرسوم والضرائب.",
    proceedToCheckout: "المتابعة لإتمام الحجز",
    checkingAvailability: "جارٍ فحص التوافر...",
    unavailableForDates: "غير متاح في التواريخ المحددة",
    checkoutTitle: "إتمام الحجز المباشر",
    checkoutSubtitle: "ثلاث خطوات واضحة لتأكيد إقامتك في فندق القصر الملكي",
    step1Title: "1. ملخص الإقامة",
    step2Title: "2. بيانات الضيف",
    step3Title: "3. الدفع والتأكيد",
    continueStep: "التالي",
    backStep: "السابق",
    promoPlaceholder: "أدخل رمز الخصم (مثل ALQASR10)",
    applyPromo: "تطبيق",
    removePromo: "إزالة",
    promoApplied: "تم تطبيق الخصم بنجاح",
    promoInvalid: "رمز الخصم غير صالح أو لا ينطبق على هذه الإقامة.",
    guestFullNameLabel: "الاسم الكامل للضيف",
    guestFullNamePlaceholder: "مثال: محمد بن عبدالله العتيبي",
    guestPhoneLabel: "رقم الجوال",
    guestEmailLabel: "البريد الإلكتروني",
    arrivalTimeLabel: "وقت الوصول المتوقع (اختياري)",
    arrivalTimePlaceholder: "مثال: 16:00",
    specialRequestsLabel: "طلبات خاصة (اختياري)",
    specialRequestsPlaceholder: "غرفة هادئة، وسائد إضافية، سرير طفل...",
    paymentChoiceTitle: "اختر وسيلة إتمام الحجز",
    payOnlineTitle: "الدفع الإلكتروني الآن (تأكيد فوري)",
    payOnlineDesc:
      "ادفع بأمان عبر مدى أو البطاقة الائتمانية أو Apple Pay لتأكيد حجزك فوراً.",
    payReceptionTitle: "الحجز الآن والدفع عند الاستقبال",
    payReceptionDesc:
      "ثبّت حجزك فوراً وادفع عند الوصول في مكتب الاستقبال نقداً أو عبر الشبكة.",
    onlineDisabledNotice:
      "الدفع الإلكتروني متوقف مؤقتاً؛ يتم تأكيد الحجز حالياً للدفع عند الوصول في الاستقبال.",
    selectOnlineMethod: "اختر بوابة الدفع الإلكتروني",
    completeBookingBtn: "تأكيد وإنشاء الحجز",
    creatingBookingBtn: "جارٍ تثبيت الحجز...",
    sandboxPaymentTitle: "محاكي بوابة الدفع الآمنة (بيئة التطوير)",
    sandboxPaymentBody:
      "سيتم إرسال توقيع تشفيري موثق (HMAC-SHA256) إلى نقطة Webhook الرسمية لتأكيد الدفع وتحديث حالة الحجز إلى PAID_ONLINE.",
    sandboxConfirmBtn: "إتمام ومحاكاة الدفع الإلكتروني الموثق",
    sandboxProcessingBtn: "جارٍ توثيق الدفع عبر Webhook...",
    receiptTitle: "تأكيد الحجز الرسمي",
    receiptSubtitle: "شكراً لاختيارك فندق القصر الملكي بالرياض",
    bookingRefLabel: "رقم مرجع الحجز",
    copyRefBtn: "نسخ المرجع",
    copiedRefBtn: "تم النسخ",
    printReceiptBtn: "طباعة الإيصال",
    paymentStatusLabel: "حالة الدفع",
    bookingStatusLabel: "حالة الحجز",
    badgePaidOnline: "مدفوع إلكترونياً (PAID ONLINE)",
    badgePaidReception: "مدفوع في الاستقبال",
    badgeUnpaidReception: "غير مدفوع — الدفع عند الاستقبال",
    badgeRefunded: "مسترد",
    badgePending: "قيد الانتظار",
    badgeConfirmed: "مؤكد",
    badgeCheckedIn: "مسجل الدخول",
    badgeCheckedOut: "مغادر",
    badgeCancelled: "ملغى",
    verifyGateTitle: "التحقق من هوية الضيف",
    verifyGateSubtitle:
      "لحماية خصوصيتك، أدخل رقم الجوال أو الاسم الأخير المسجل في الحجز لعرض الإيصال.",
    verifyInputLabel: "رقم الجوال أو الاسم الأخير",
    verifyInputPlaceholder: "+9665... أو العتيبي",
    verifySubmitBtn: "عرض تفاصيل الحجز",
    findBookingTitle: "الاستعلام عن حجز قائم",
    findBookingSubtitle:
      "أدخل رقم مرجع الحجز مع رقم الجوال أو الاسم الأخير للوصول الفوري إلى إيصالك.",
    bookingRefInputLabel: "رقم مرجع الحجز (مثال: QSR-2026-1001)",
    footerContactTitle: "التواصل والموقع",
    footerHoursTitle: "مواعيد الوصول والمغادرة",
    footerCheckIn: "تسجيل الوصول: 3:00 عصراً",
    footerCheckOut: "المغادرة: 12:00 ظهراً",
    footerStaffAccess: "بوابة الموظفين",
    footerRights: "فندق القصر الملكي — الرياض. جميع الحقوق محفوظة.",
    maintenanceStaffHint: "دخول طاقم الإدارة",
    errNameShort: "يرجى إدخال الاسم الكامل (حرفان على الأقل).",
    errPhoneInvalid: "يرجى إدخال رقم جوال دولي صحيح.",
    errEmailInvalid: "يرجى إدخال بريد إلكتروني صحيح.",
    amenityLabels: {
      wifi_high_speed: "إنترنت فائق السرعة",
      smart_tv: "شاشة ذكية 65 بوصة",
      espresso_machine: "آلة إسبرسو مختصة",
      rain_shower: "دش مطري فاخر",
      safe_box: "خزنة إلكترونية",
    },

    // Phase 3 Reception & In-Room keys
    recNavBookings: "الحجوزات والوصول",
    recNavRequests: "طابور طلبات الغرف",
    recLiveConnected: "متصل لحظياً",
    recSearchPlaceholder: "ابحث برقم المرجع أو اسم الضيف أو الجوال...",
    recFilterAll: "الكل",
    recFilterArrivals: "وصول اليوم",
    recFilterUnpaid: "غير مدفوع",
    recFilterPaid: "مدفوع",
    recFilterCheckedIn: "مسجل الدخول",
    recKpiArrivals: "وصول اليوم",
    recKpiUnpaid: "بانتظار الدفع",
    recKpiCheckedIn: "نزلاء مقيمون",
    recKpiAvailRooms: "غرف متاحة",
    recColRef: "المرجع",
    recColGuest: "الضيف",
    recColSuiteDates: "الجناح والتواريخ",
    recColStatus: "الحالة والدفع",
    recColTotal: "الإجمالي",
    recColAction: "إجراء",
    recOpenDrawer: "إدارة",
    recBadgeBookedUnpaid: "محجوز – غير مدفوع (الدفع بالاستقبال)",
    recBadgePaidOnline: "مدفوع إلكترونياً – مؤكد",
    recBadgePaidReception: "مدفوع في الاستقبال",
    recBadgeCheckedIn: "مسجل الدخول",
    recBadgeCheckedOut: "تمت المغادرة",
    recBadgeCancelled: "ملغى",
    recDrawerTitle: "ملف الحجز وتشغيل الاستقبال",
    recCollectPaymentTitle: "تحصيل الدفع وتوثيق السداد",
    recMethodCash: "نقداً (CASH)",
    recMethodPos: "بطاقة / شبكة (POS CARD)",
    recReceiptRefPlaceholder: "رقم مرجع الإيصال (اختياري)",
    recConfirmPaidBtn: "تأكيد استلام الدفع",
    recCheckInTitle: "تسجيل دخول الضيف وتخصيص الغرفة",
    recSelectRoomLabel: "اختر رقم الغرفة المتاحة",
    recNeedsCleaningTag: "يحتاج تنظيف",
    recMarkCleanBtn: "تأكيد جاهزية الغرفة",
    recCheckInBtn: "تسجيل الدخول وإصدار PIN / QR",
    recCheckOutBtn: "تسجيل المغادرة وإنهاء الجلسة",
    recCheckOutWarning:
      "سيؤدي تسجيل المغادرة إلى إلغاء صلاحية PIN وواي فاي وطلبات الغرفة فوراً.",
    recWelcomeSlipTitle: "بطاقة الترحيب ودخول الغرفة الذكية",
    recWelcomeSlipSubtitle: "يرجى تسليم رمز الدخول أو مسح رمز QR للضيف",
    recPinCodeLabel: "رمز الدخول للغرفة (PIN)",
    recCopyPin: "نسخ الرمز",
    recCopyQrUrl: "نسخ رابط الدخول الموقّع",
    recPrintSlip: "طباعة البطاقة",
    recQueueTitle: "مراقبة خدمة الغرف والتدبير المنزلي",
    recQueueSubtitle: "استقبال الطلبات لحظياً مع تنبيه مرئي وصوتي",
    recOrdersTab: "طلبات خدمة الغرف",
    recHousekeepingTab: "طلبات التدبير المنزلي",
    recMuteAlerts: "كتم التنبيه الصوتي",
    recEnableAlerts: "تفعيل التنبيه الصوتي",
    recNoRequests: "لا توجد طلبات مسجلة حالياً.",
    recRoomBadge: "غرفة",
    roomInactiveTitle: "بوابة الغرفة الذكية غير مفعّلة حالياً",
    roomInactiveBody:
      "تتفعل بوابة الغرفة الذكية تلقائياً فور إتمام تسجيل الدخول لدى مكتب الاستقبال. نتمنى لكم إقامة سعيدة في فندق القصر الملكي.",
    roomInvalidTokenError: "رابط الدخول غير صالح أو منتهي الصلاحية؛ يرجى إدخال رمز PIN.",
    roomWelcomePrefix: "مرحباً بك",
    roomCallReception: "اتصال بالاستقبال",
    roomWifiTitle: "شبكة الواي فاي للغرفة",
    roomWifiSsid: "اسم الشبكة (SSID)",
    roomWifiPass: "كلمة المرور",
    roomWifiCopy: "نسخ كلمة المرور",
    roomWifiCopied: "تم نسخ كلمة المرور",
    roomWifiShow: "إظهار",
    roomWifiHide: "إخفاء",
    roomWifiScanHint: "امسح الرمز بكاميرا الجوال للاتصال المباشر",
    roomDirectoryTitle: "دليل خدمات الفندق",
    roomBreakfastHours: "الإفطار",
    roomSpaHours: "السبا والنادي الصحي",
    roomExtensions: "التحويلات الداخلية",
    roomServiceTitle: "قائمة خدمة الغرف",
    roomServiceEmptyCart: "أضف أطباقاً من القائمة للطلب إلى غرفتك.",
    roomCartTitle: "سلة طلب الغرفة",
    roomCartItemsCount: "عناصر",
    roomCartNotesPlaceholder: "ملاحظات للطاهي أو الحساسية الغذائية (اختياري)...",
    roomSubmitOrderBtn: "إرسال الطلب إلى الغرفة",
    roomSubmittingOrderBtn: "جارٍ إرسال الطلب...",
    roomActiveOrdersTitle: "متابعة طلبات خدمة الغرف",
    roomHousekeepingTitle: "التدبير المنزلي والكونسيرج",
    roomHousekeepingNotesPlaceholder: "تفاصيل إضافية (اختياري)...",
    roomHkCleaning: "تنظيف الغرفة",
    roomHkTowels: "مناشف إضافية",
    roomHkAmenities: "مستلزمات ومياه",
    roomHkMaintenance: "بلاغ صيانة",
    roomHkSubmitBtn: "إرسال الطلب",
    roomActiveHkTitle: "حالة طلبات التدبير المنزلي",
    roomSessionRevokedNotice:
      "انتهت جلسة الإقامة أو تم تسجيل المغادرة. تم قفل الوصول لحماية خصوصيتك.",
    orderStatusLabels: {
      PENDING: "قيد الاستلام",
      PREPARING: "قيد التحضير",
      DELIVERING: "في الطريق للغرفة",
      COMPLETED: "تم التسليم",
      CANCELLED: "ملغى",
    },
    hkStatusLabels: {
      PENDING: "بانتظار التوجيه",
      IN_PROGRESS: "جارٍ التنفيذ",
      COMPLETED: "مكتمل",
      CANCELLED: "ملغى",
    },

    // Phase 4 Admin & Owner keys
    adminNavControl: "مركز التحكم والميزات",
    adminNavAudit: "سجل التدقيق الأمني",
    adminFlagsSubtitle:
      "مفاتيح التحكم الفوري لوحدات المنصة — تُطبق فوراً على الواجهات وحماية واجهات البرمجة.",
    adminLastModified: "آخر تعديل",
    adminBrandingTitle: "الهوية البيضاء وإعدادات العلامة التجارية",
    adminBrandingSubtitle: "تخصيص اسم الفندق، العملة، الألوان، وبيانات التواصل.",
    adminSaveBranding: "حفظ إعدادات العلامة",
    adminOwnersTitle: "حوكمة حسابات ملاك الفندق",
    adminOwnersSubtitle: "إنشاء وإدارة وتعليق وإعادة تعيين كلمة مرور حسابات HOTEL_OWNER.",
    adminAddOwner: "إضافة مالك فندق",
    adminResetPassword: "تعيين كلمة مرور",
    adminSuspend: "تعليق",
    adminReactivate: "إعادة تفعيل",
    adminAuditTitle: "سجل التدقيق الأمني والعمليات (للقراءة فقط)",
    adminAuditSubtitle:
      "سجل غير قابل للتعديل أو الحذف يوثّق المدفوعات، الأسعار، تسجيل الدخول، وتبديل الميزات.",
    adminAuditSearchPlaceholder: "ابحث بالإجراء أو الهدف أو الدور...",
    ownerNavOverview: "نظرة تنفيذية",
    ownerNavRooms: "الغرف والتسعير",
    ownerNavServices: "الخدمات والواي فاي",
    ownerNavStaff: "موظفو الاستقبال",
    ownerRangeToday: "اليوم",
    ownerRange7d: "7 أيام",
    ownerRange30d: "30 يوماً",
    ownerRangeCustom: "مخصص",
    ownerKpiOccupancy: "معدل الإشغال الحالي",
    ownerKpiTotalRevenue: "إجمالي الإيرادات المحصّلة",
    ownerKpiRoomService: "إيرادات خدمة الغرف",
    ownerKpiPendingUnpaid: "مستحقات قيد الانتظار",
    ownerRevenueSplitTitle: "توزيع الإيرادات حسب قناة السداد",
    ownerDailyTrendTitle: "اتجاه الإيرادات اليومي",
    ownerTopSuitesTitle: "أعلى فئات الأجنحة أداءً",
    ownerRoomTypesTitle: "إدارة فئات الغرف والتسعير",
    ownerPhysicalRoomsTitle: "إدارة الغرف الفعلية والحالة",
    ownerAddRoomType: "إضافة فئة غرفة",
    ownerAddRoom: "إضافة غرفة فعلية",
    ownerServicesMenuTitle: "قائمة خدمة الغرف والفئات",
    ownerWifiDirectoryTitle: "بيانات الواي فاي ودليل الضيف",
    ownerManagedByAdminBadge: "وحدة مُدارة بواسطة مسؤول المنصة",
    ownerStaffTitle: "إدارة طاقم الاستقبال والكاشير",
    ownerStaffSubtitle:
      "إنشاء وتعديل وتعطيل حسابات RECEPTIONIST فقط مع منع تصعيد الصلاحيات.",
    ownerAddReceptionist: "إضافة موظف استقبال",
    ownerSaveBtn: "حفظ التغييرات",
    ownerSavedMsg: "تم الحفظ وتوثيق العملية في سجل التدقيق.",
    ownerActiveBadge: "نشط",
    ownerSuspendedBadge: "معلّق",
  },
  en: {
    // Phase 1 keys (preserved intact)
    hotelName: "Al-Qasr Royal Hotel",
    hotelLocation: "Riyadh, Saudi Arabia",
    phase1Badge: "Phase 1 — Foundation & Security Core",
    phase1Title: "Direct Hotel Booking & Smart Guest Experience Platform",
    phase1Subtitle:
      "PostgreSQL schema, RBAC guards, Feature Flags engine, and hardened session security are initialized. Full UI portals follow in Phases 2–4.",
    navLogin: "Staff Sign In",
    navHealth: "System Health (/api/health)",
    navReception: "Reception Portal",
    navOwner: "Hotel Owner Portal",
    navAdmin: "Platform Owner Portal",
    navSampleRoom: "Room 201 Gate (PIN: 482910)",
    loginTitle: "Staff Portal Sign In",
    loginSubtitle: "Protected by HTTP-Only sessions, rate limiting, and RBAC",
    emailLabel: "Email Address",
    passwordLabel: "Password",
    signInButton: "Sign In",
    signingInButton: "Authenticating...",
    signOutButton: "Sign Out",
    maintenanceTitle: "Platform Under Scheduled Maintenance",
    maintenanceBody:
      "We are performing scheduled upgrades to elevate your hospitality experience. Please return shortly or contact our reception desk.",
    roomGateTitle: "Smart Room Portal",
    roomGateSubtitle: "Enter your 6-digit stay PIN to access in-room services",
    roomPinLabel: "Stay Access PIN (6 digits)",
    roomPinButton: "Unlock Room Portal",
    verifyingPinButton: "Verifying PIN...",
    activeSessionBadge: "Active Stay Session",
    featureFlagsTitle: "Feature Flags Control Engine",
    auditLogsTitle: "Immutable Security Audit Log",
    statusEnabled: "Enabled",
    statusDisabled: "Disabled",

    // Phase 2 Public Booking keys
    navSuites: "Suites & Rooms",
    navFindBooking: "Manage Booking",
    navBookNow: "Reserve Stay",
    heroEyebrow: "Al Olaya • Riyadh",
    heroTitle: "Saudi Hospitality in Its Quietest Luxury Form",
    heroTagline:
      "Book directly at Al-Qasr Royal Hotel for guaranteed best rates, instant reservation confirmation, and tailored stays.",
    searchCheckIn: "Check-in",
    searchCheckOut: "Check-out",
    searchAdults: "Adults",
    searchChildren: "Children",
    searchSubmit: "Search Availability",
    searchInvalidDates: "Check-out date must be after check-in date.",
    highlightsEyebrow: "Direct Booking Privileges",
    highlightsTitle: "Considered Luxury From Arrival to Departure",
    highlight1Title: "Prime Riyadh Address",
    highlight1Body:
      "Situated on King Fahd Road in Al Olaya, moments from financial towers and cultural landmarks.",
    highlight2Title: "Transparent Direct Rates",
    highlight2Body:
      "No hidden intermediary fees—itemized taxes upfront with priority consideration for early check-in.",
    highlight3Title: "Connected In-Room Experience",
    highlight3Body:
      "Seamless digital stay portal for in-room dining, housekeeping, and encrypted guest Wi-Fi.",
    featuredEyebrow: "The Collection",
    featuredTitle: "Signature Rooms & Suites",
    featuredSubtitle:
      "Architectural calm, bespoke textiles, and sweeping views across the Riyadh skyline.",
    viewAllSuites: "Explore All Suites",
    exploreSuite: "View Details",
    reserveSuite: "Reserve",
    perNight: "per night",
    sqmUnit: "m²",
    upToGuests: "Up to",
    adultsLabel: "Adults",
    childrenLabel: "Children",
    roomsLeft: "{count} units remaining",
    soldOut: "Sold out for selected dates",
    availableBadge: "Available",
    roomsPageTitle: "Available Rooms & Suites",
    roomsPageSubtitle:
      "Live unit availability calculated directly from our hotel inventory for your stay dates.",
    noRoomsFitOccupancy:
      "Selected guest count exceeds this suite's capacity; consider a larger suite or multiple rooms.",
    backToSuites: "Back to Rooms & Suites",
    roomSpecsTitle: "Suite Specifications",
    amenitiesTitle: "Included Amenities",
    cancellationTitle: "Cancellation Policy",
    sizeLabel: "Suite Size",
    bedLabel: "Bedding",
    viewLabel: "View",
    occupancyLabel: "Max Occupancy",
    galleryPhotosCount: "photos",
    stickyPriceTitle: "Transparent Price Summary",
    nightlyRateLabel: "Nightly Rate",
    nightsCountLabel: "Nights",
    roomSubtotalLabel: "Room Subtotal",
    promoDiscountLabel: "Promo Discount",
    municipalityFeeLabel: "Municipality Fee (5%)",
    vatLabel: "VAT (15%)",
    totalAmountLabel: "Total Due",
    taxesIncludedNote: "Final itemized total calculated server-side including all taxes.",
    proceedToCheckout: "Proceed to Checkout",
    checkingAvailability: "Checking live availability...",
    unavailableForDates: "Unavailable for selected dates",
    checkoutTitle: "Complete Direct Reservation",
    checkoutSubtitle: "Three transparent steps to confirm your stay at Al-Qasr Royal Hotel",
    step1Title: "1. Stay Summary",
    step2Title: "2. Guest Details",
    step3Title: "3. Payment & Confirm",
    continueStep: "Continue",
    backStep: "Back",
    promoPlaceholder: "Enter promo code (e.g. ALQASR10)",
    applyPromo: "Apply",
    removePromo: "Remove",
    promoApplied: "Promo code applied",
    promoInvalid: "Promo code is invalid or does not meet stay criteria.",
    guestFullNameLabel: "Guest Full Name",
    guestFullNamePlaceholder: "e.g. Mohammed Al-Otaibi",
    guestPhoneLabel: "Mobile Number",
    guestEmailLabel: "Email Address",
    arrivalTimeLabel: "Estimated Arrival Time (optional)",
    arrivalTimePlaceholder: "e.g. 16:00",
    specialRequestsLabel: "Special Requests (optional)",
    specialRequestsPlaceholder: "High floor, extra pillows, airport transfer...",
    paymentChoiceTitle: "Choose How to Complete Your Booking",
    payOnlineTitle: "Pay Online Now (Instant Confirmed)",
    payOnlineDesc:
      "Pay securely via Mada, Credit Card, or Apple Pay for immediate confirmed status.",
    payReceptionTitle: "Reserve Now & Pay at Reception",
    payReceptionDesc:
      "Lock in your room right now and settle payment in person upon arrival at reception.",
    onlineDisabledNotice:
      "Online payments are currently paused; reservations are confirmed for payment at reception upon arrival.",
    selectOnlineMethod: "Select Online Payment Method",
    completeBookingBtn: "Confirm Reservation",
    creatingBookingBtn: "Securing Your Room...",
    sandboxPaymentTitle: "Secure Payment Gateway Simulator (Development)",
    sandboxPaymentBody:
      "Dispatches a cryptographically signed HMAC-SHA256 webhook to /api/webhooks/payments to verify amount and transition booking status to PAID_ONLINE.",
    sandboxConfirmBtn: "Complete Simulated Verified Payment",
    sandboxProcessingBtn: "Verifying Webhook Signature...",
    receiptTitle: "Official Reservation Confirmation",
    receiptSubtitle: "We look forward to welcoming you at Al-Qasr Royal Hotel, Riyadh",
    bookingRefLabel: "Booking Reference",
    copyRefBtn: "Copy Ref",
    copiedRefBtn: "Copied",
    printReceiptBtn: "Print Receipt",
    paymentStatusLabel: "Payment Status",
    bookingStatusLabel: "Booking Status",
    badgePaidOnline: "PAID ONLINE",
    badgePaidReception: "PAID AT RECEPTION",
    badgeUnpaidReception: "UNPAID – PAY AT RECEPTION",
    badgeRefunded: "REFUNDED",
    badgePending: "PENDING",
    badgeConfirmed: "CONFIRMED",
    badgeCheckedIn: "CHECKED IN",
    badgeCheckedOut: "CHECKED OUT",
    badgeCancelled: "CANCELLED",
    verifyGateTitle: "Verify Guest Identity",
    verifyGateSubtitle:
      "To protect guest privacy, enter the phone number or last name on the reservation to view your receipt.",
    verifyInputLabel: "Phone Number or Last Name",
    verifyInputPlaceholder: "+9665... or Al-Otaibi",
    verifySubmitBtn: "Unlock Reservation Receipt",
    findBookingTitle: "Find Your Reservation",
    findBookingSubtitle:
      "Enter your booking reference alongside your phone number or last name.",
    bookingRefInputLabel: "Booking Reference (e.g. QSR-2026-1001)",
    footerContactTitle: "Location & Concierge",
    footerHoursTitle: "Arrival & Departure",
    footerCheckIn: "Check-in: 15:00",
    footerCheckOut: "Check-out: 12:00",
    footerStaffAccess: "Staff Portal",
    footerRights: "Al-Qasr Royal Hotel — Riyadh. All rights reserved.",
    maintenanceStaffHint: "Staff Portal Login",
    errNameShort: "Please enter the guest's full name (minimum 2 characters).",
    errPhoneInvalid: "Please enter a valid international phone number.",
    errEmailInvalid: "Please enter a valid email address.",
    amenityLabels: {
      wifi_high_speed: "High-Speed Wi-Fi",
      smart_tv: '65" Smart TV',
      espresso_machine: "Artisanal Espresso",
      rain_shower: "Rainfall Shower",
      safe_box: "In-Room Safe",
    },

    // Phase 3 Reception & In-Room keys
    recNavBookings: "Reservations & Arrivals",
    recNavRequests: "Live Requests Queue",
    recLiveConnected: "Live Synced",
    recSearchPlaceholder: "Search by Booking Ref, Guest Name, or Phone...",
    recFilterAll: "All",
    recFilterArrivals: "Today's Arrivals",
    recFilterUnpaid: "Unpaid",
    recFilterPaid: "Paid",
    recFilterCheckedIn: "Checked In",
    recKpiArrivals: "Today's Arrivals",
    recKpiUnpaid: "Unpaid Bookings",
    recKpiCheckedIn: "Checked In",
    recKpiAvailRooms: "Available Rooms",
    recColRef: "Reference",
    recColGuest: "Guest",
    recColSuiteDates: "Suite & Dates",
    recColStatus: "Status & Payment",
    recColTotal: "Total",
    recColAction: "Manage",
    recOpenDrawer: "Inspect",
    recBadgeBookedUnpaid: "BOOKED – UNPAID (Pay at Reception)",
    recBadgePaidOnline: "PAID ONLINE – CONFIRMED",
    recBadgePaidReception: "PAID AT RECEPTION",
    recBadgeCheckedIn: "CHECKED IN",
    recBadgeCheckedOut: "CHECKED OUT",
    recBadgeCancelled: "CANCELLED",
    recDrawerTitle: "Guest Reservation & Front-Desk Actions",
    recCollectPaymentTitle: "Collect Payment & Mark Paid",
    recMethodCash: "Cash (CASH)",
    recMethodPos: "POS Card (POS_CARD)",
    recReceiptRefPlaceholder: "POS / Receipt Reference (optional)",
    recConfirmPaidBtn: "Confirm Payment Collected",
    recCheckInTitle: "Check-In & Assign Physical Room",
    recSelectRoomLabel: "Select Available Physical Room",
    recNeedsCleaningTag: "Needs Cleaning",
    recMarkCleanBtn: "Mark Room Clean",
    recCheckInBtn: "Check In & Issue PIN / QR",
    recCheckOutBtn: "Check Out & Revoke Stay Session",
    recCheckOutWarning:
      "Check-out immediately revokes the guest's PIN, Wi-Fi display, and in-room ordering session.",
    recWelcomeSlipTitle: "Guest Welcome Slip & Smart Room Access",
    recWelcomeSlipSubtitle: "Share the 6-digit PIN or QR check-in pass with the guest",
    recPinCodeLabel: "In-Room Access PIN",
    recCopyPin: "Copy PIN",
    recCopyQrUrl: "Copy Signed Check-In URL",
    recPrintSlip: "Print Welcome Slip",
    recQueueTitle: "Live Room Service & Housekeeping Dispatch",
    recQueueSubtitle: "Real-time incoming guest orders and service requests",
    recOrdersTab: "Room Service Orders",
    recHousekeepingTab: "Housekeeping Requests",
    recMuteAlerts: "Mute Sound Chime",
    recEnableAlerts: "Enable Sound Chime",
    recNoRequests: "No active or recent requests yet.",
    recRoomBadge: "Room",
    roomInactiveTitle: "Smart Room Portal Activates at Check-In",
    roomInactiveBody:
      "This room does not currently have an active stay session. Once reception completes your check-in, your personal portal unlocks here.",
    roomInvalidTokenError: "Check-in QR link is invalid or expired; please enter your 6-digit PIN.",
    roomWelcomePrefix: "Welcome",
    roomCallReception: "Call Reception",
    roomWifiTitle: "In-Room Wi-Fi Access",
    roomWifiSsid: "Network (SSID)",
    roomWifiPass: "Password",
    roomWifiCopy: "Copy Password",
    roomWifiCopied: "Password copied",
    roomWifiShow: "Reveal",
    roomWifiHide: "Hide",
    roomWifiScanHint: "Scan with your phone camera to connect instantly",
    roomDirectoryTitle: "Hotel Directory & Hours",
    roomBreakfastHours: "Breakfast",
    roomSpaHours: "Spa & Fitness",
    roomExtensions: "Internal Extensions",
    roomServiceTitle: "In-Room Dining Menu",
    roomServiceEmptyCart: "Select dishes from the menu to order to your room.",
    roomCartTitle: "Your Room Order",
    roomCartItemsCount: "items",
    roomCartNotesPlaceholder: "Dietary preferences or special notes (optional)...",
    roomSubmitOrderBtn: "Place Room Service Order",
    roomSubmittingOrderBtn: "Sending to Kitchen...",
    roomActiveOrdersTitle: "Live Order Status Tracker",
    roomHousekeepingTitle: "Housekeeping & Concierge",
    roomHousekeepingNotesPlaceholder: "Optional notes for housekeeping...",
    roomHkCleaning: "Room Cleaning",
    roomHkTowels: "Extra Towels",
    roomHkAmenities: "Toiletries & Water",
    roomHkMaintenance: "Maintenance",
    roomHkSubmitBtn: "Send Request",
    roomActiveHkTitle: "Live Housekeeping Tracker",
    roomSessionRevokedNotice:
      "Your stay session has ended or been checked out. Room access is now locked.",
    orderStatusLabels: {
      PENDING: "Pending",
      PREPARING: "Preparing",
      DELIVERING: "Delivering",
      COMPLETED: "Completed",
      CANCELLED: "Cancelled",
    },
    hkStatusLabels: {
      PENDING: "Pending",
      IN_PROGRESS: "In Progress",
      COMPLETED: "Completed",
      CANCELLED: "Cancelled",
    },

    // Phase 4 Admin & Owner keys
    adminNavControl: "Control Center",
    adminNavAudit: "Audit Logs",
    adminFlagsSubtitle:
      "Live kill switches across the platform—persisted to PostgreSQL and enforced on APIs immediately.",
    adminLastModified: "Last modified",
    adminBrandingTitle: "White-Label & Hotel Branding",
    adminBrandingSubtitle:
      "Configure bilingual hotel name, logo URL, currency, brand accents, and contact channels.",
    adminSaveBranding: "Save Branding Settings",
    adminOwnersTitle: "Hotel Owner Account Governance",
    adminOwnersSubtitle: "Create, edit, suspend, or reset passwords for HOTEL_OWNER accounts.",
    adminAddOwner: "Add Hotel Owner",
    adminResetPassword: "Reset Password",
    adminSuspend: "Suspend",
    adminReactivate: "Reactivate",
    adminAuditTitle: "Immutable Security & Activity Audit Log",
    adminAuditSubtitle:
      "Append-only read-only timeline capturing payments, pricing edits, check-ins, and feature toggles.",
    adminAuditSearchPlaceholder: "Search by action, target, or actor...",
    ownerNavOverview: "Overview",
    ownerNavRooms: "Rooms & Pricing",
    ownerNavServices: "Services & Wi-Fi",
    ownerNavStaff: "Front-Desk Staff",
    ownerRangeToday: "Today",
    ownerRange7d: "7 Days",
    ownerRange30d: "30 Days",
    ownerRangeCustom: "Custom",
    ownerKpiOccupancy: "Current Occupancy Rate",
    ownerKpiTotalRevenue: "Collected Revenue",
    ownerKpiRoomService: "Room Service Revenue",
    ownerKpiPendingUnpaid: "Pending Unpaid",
    ownerRevenueSplitTitle: "Revenue Split by Payment Channel",
    ownerDailyTrendTitle: "Daily Revenue Trend",
    ownerTopSuitesTitle: "Top-Performing Room Types",
    ownerRoomTypesTitle: "Room Types & Pricing",
    ownerPhysicalRoomsTitle: "Physical Rooms & Availability Blocks",
    ownerAddRoomType: "Add Room Type",
    ownerAddRoom: "Add Physical Room",
    ownerServicesMenuTitle: "Room Service Categories & Menu",
    ownerWifiDirectoryTitle: "Guest Wi-Fi & Hotel Directory",
    ownerManagedByAdminBadge: "Module managed by Platform Administrator",
    ownerStaffTitle: "Front-Desk Staff Management",
    ownerStaffSubtitle:
      "Create, edit, and deactivate RECEPTIONIST accounts only. Role escalation is blocked server-side.",
    ownerAddReceptionist: "Add Receptionist",
    ownerSaveBtn: "Save Changes",
    ownerSavedMsg: "Saved and recorded in audit log.",
    ownerActiveBadge: "Active",
    ownerSuspendedBadge: "Suspended",
  },
};

export function getDictionary(locale: Locale): AppDictionary {
  return DICTIONARIES[locale];
}

export function formatCurrency(
  amount: number | string,
  currency: string,
  locale: Locale
): string {
  const num = typeof amount === "string" ? Number(amount) : amount;
  const formatted = new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
  return `${formatted} ${currency}`;
}

export function formatDateLocalized(isoDate: string, locale: Locale): string {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}
