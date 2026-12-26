import type { LanguageCode, LocalizedText } from "../types/hotel";

export const SUPPORTED_LANGUAGES: Array<{
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  dir: "rtl" | "ltr";
}> = [
  { code: "ar", label: "Arabic", nativeLabel: "العربية", dir: "rtl" },
  { code: "en", label: "English", nativeLabel: "English", dir: "ltr" },
  { code: "fr", label: "French", nativeLabel: "Français", dir: "ltr" },
  { code: "tr", label: "Turkish", nativeLabel: "Türkçe", dir: "ltr" },
];

export function pickLocalized(
  text: LocalizedText | undefined,
  lang: LanguageCode
): string {
  if (!text) return "";
  return text[lang] || text.en || text.ar || "";
}

type TranslationDictionary = Record<
  string,
  { ar: string; en: string; fr?: string; tr?: string }
>;

export const UI_TRANSLATIONS: TranslationDictionary = {
  // Navigation & Common
  "nav.home": { ar: "الرئيسية", en: "Home", fr: "Accueil", tr: "Ana Sayfa" },
  "nav.dining": { ar: "المطعم والبوفيه", en: "Dining & Buffet", fr: "Restauration", tr: "Restoran" },
  "nav.requests": { ar: "الطلبات", en: "Requests", fr: "Services", tr: "Talepler" },
  "nav.concierge": { ar: "الكونسيرج", en: "Concierge", fr: "Conciergerie", tr: "Konsiyerj" },
  "common.room": { ar: "غرفة", en: "Room", fr: "Chambre", tr: "Oda" },
  "common.copy": { ar: "نسخ", en: "Copy", fr: "Copier", tr: "Kopyala" },
  "common.darkMode": { ar: "الوضع الليلي", en: "Dark Mode", fr: "Mode sombre", tr: "Karanlık Mod" },
  "common.lightMode": { ar: "الوضع النهاري", en: "Light Mode", fr: "Mode clair", tr: "Aydınlık Mod" },
  "common.copied": { ar: "تم النسخ", en: "Copied", fr: "Copié", tr: "Kopyalandı" },
  "common.close": { ar: "إغلاق", en: "Close", fr: "Fermer", tr: "Kapat" },
  "common.cancel": { ar: "إلغاء", en: "Cancel", fr: "Annuler", tr: "İptal" },
  "common.confirm": { ar: "تأكيد", en: "Confirm", fr: "Confirmer", tr: "Onayla" },
  "common.save": { ar: "حفظ التغييرات", en: "Save Changes", fr: "Enregistrer", tr: "Kaydet" },
  "common.delete": { ar: "حذف", en: "Delete", fr: "Supprimer", tr: "Sil" },
  "common.search": { ar: "ابحث هنا...", en: "Search...", fr: "Rechercher...", tr: "Ara..." },
  "common.free": { ar: "مجاني", en: "Complimentary", fr: "Offert", tr: "Ücretsiz" },
  "common.justNow": { ar: "الآن", en: "Just now", fr: "À l'instant", tr: "Az önce" },
  "common.total": { ar: "الإجمالي", en: "Total", fr: "Total", tr: "Toplam" },
  "common.guests": { ar: "أشخاص", en: "guests", fr: "personnes", tr: "kişi" },
  "common.care": { ar: "صيانة", en: "Care", fr: "Entretien", tr: "Bakım" },

  // Departments
  "dept.kitchen": { ar: "المطبخ والبوفيه", en: "Kitchen & Buffet", fr: "Cuisine & Buffet", tr: "Mutfak ve Büfe" },
  "dept.room_service": { ar: "خدمة الغرف", en: "Room Service", fr: "Room Service", tr: "Oda Servisi" },
  "dept.housekeeping": { ar: "التدبير المنزلي", en: "Housekeeping", fr: "Service d'étage", tr: "Kat Hizmetleri" },
  "dept.maintenance": { ar: "الصيانة", en: "Maintenance", fr: "Maintenance", tr: "Teknik Servis" },
  "dept.reception": { ar: "الاستقبال", en: "Reception", fr: "Réception", tr: "Resepsiyon" },

  // Guest Portal Wi-Fi (Honest tools only)
  "guest.wifiTitle": { ar: "اتصال Wi-Fi", en: "Wi-Fi Access", fr: "Accès Wi-Fi", tr: "Wi-Fi Bağlantısı" },
  "guest.wifiPassword": { ar: "كلمة المرور", en: "Password", fr: "Mot de passe", tr: "Şifre" },
  "guest.showWifiQr": { ar: "رمز QR", en: "QR Code", fr: "Code QR", tr: "QR Kod" },
  "guest.hideWifiQr": { ar: "إخفاء", en: "Hide", fr: "Masquer", tr: "Gizle" },
  "guest.scanToConnect": { ar: "وجّه الكاميرا نحو الرمز للانضمام فوراً", en: "Point your camera at the code to join instantly", fr: "Scannez le code avec votre appareil photo", tr: "Anında bağlanmak için kameranızı tutun" },
  "guest.wifiIosProfile": { ar: "ملف iPhone", en: "iOS Profile", fr: "Profil iOS", tr: "iOS Profili" },
  "guest.wifiHonestNote": { ar: "امسح الرمز أو انسخ كلمة المرور", en: "Scan QR or copy password", fr: "Scannez le QR ou copiez le code", tr: "QR tarayın veya şifreyi kopyalayın" },
  "guest.back": { ar: "رجوع", en: "Back", fr: "Retour", tr: "Geri" },
  "guest.servicesHub": { ar: "خدمات الغرفة", en: "Suite Services", fr: "Services", tr: "Oda Hizmetleri" },
  "guest.tileDiningSub": { ar: "طعام وبوفيه 24/7", en: "24/7 Dining & Buffet", fr: "Restauration 24h/24", tr: "7/24 Yemek & Büfe" },
  "guest.tileServicesSub": { ar: "مناشف، مياه، تنظيف", en: "Towels, water & care", fr: "Serviettes, eau, ménage", tr: "Havlu, su, temizlik" },
  "guest.tileUpgradesSub": { ar: "مغادرة متأخرة وباقات", en: "Late checkout & spa", fr: "Départ tardif & spa", tr: "Geç çıkış & spa" },
  "guest.tileMaintSub": { ar: "تكييف، إضاءة، سباكة", en: "AC, lights & tech", fr: "Clim, éclairage, tech", tr: "Klima, ışık, teknik" },
  "guest.tileGuideSub": { ar: "القبلة، المدينة، فعاليات", en: "Qibla, city & events", fr: "Qibla, ville, agenda", tr: "Kıble, şehir, etkinlik" },
  "guest.tileReceptionSub": { ar: "اتصال وواتساب فوري", en: "Call or WhatsApp", fr: "Appel ou WhatsApp", tr: "Ara veya WhatsApp" },
  "guest.myOrders": { ar: "طلباتي", en: "My Orders", fr: "Commandes", tr: "Taleplerim" },
  "guest.activeCount": { ar: "نشط", en: "active", fr: "en cours", tr: "aktif" },
  "guest.noActiveOrders": { ar: "لا طلبات نشطة", en: "No active orders", fr: "Aucune en cours", tr: "Aktif talep yok" },
  "guest.quickConnect": { ar: "اتصال سريع", en: "Quick connect", fr: "Connexion rapide", tr: "Hızlı bağlantı" },

  // Time-Aware Hero
  "hero.morningBadge": { ar: "صباح الخير • الإفطار", en: "Good Morning • Breakfast", fr: "Bonjour • Petit-déjeuner", tr: "Günaydın • Kahvaltı" },
  "hero.breakfastEndsIn": { ar: "ينتهي البوفيه خلال", en: "Buffet closes in", fr: "Fin du buffet dans", tr: "Büfe kapanışına" },
  "hero.orderCoffee": { ar: "طلب إفطار أو قهوة", en: "Order Breakfast or Coffee", fr: "Commander petit-déjeuner", tr: "Kahvaltı ve kahve sipariş et" },
  "hero.checkoutBadge": { ar: "ما قبل المغادرة", en: "Pre-Checkout", fr: "Avant le départ", tr: "Çıkış öncesi" },
  "hero.needExtraTime": { ar: "هل ترغب بوقت إضافي؟", en: "Would you like extra time?", fr: "Souhaitez-vous prolonger ?", tr: "Ekstra zamana ihtiyacınız var mı?" },
  "hero.requestLateCheckout": { ar: "تمديد المغادرة", en: "Late Checkout", fr: "Départ tardif", tr: "Geç çıkış" },
  "hero.eveningBadge": { ar: "مساء الخير • العشاء", en: "Good Evening • Dinner", fr: "Bonsoir • Dîner", tr: "İyi akşamlar • Akşam yemeği" },
  "hero.eveningTitle": { ar: "اختيارات الشيف للعشاء", en: "Chef's evening selections", fr: "Sélections du chef", tr: "Şefin akşam seçkisi" },
  "hero.browseDinner": { ar: "تصفح القائمة", en: "Browse Menu", fr: "Voir la carte", tr: "Menüyü incele" },
  "hero.nightBadge": { ar: "إقامة هانئة", en: "Quiet Luxury Stay", fr: "Séjour paisible", tr: "Huzurlu konaklama" },
  "hero.nightTitle": { ar: "كل خدمات غرفتك بين يديك", en: "Every suite service, right here", fr: "Vos services à portée de main", tr: "Tüm oda hizmetleri elinizin altında" },

  // Live Tracker
  "tracker.title": { ar: "متابعة الطلبات", en: "Live Tracker", fr: "Suivi en direct", tr: "Canlı takip" },
  "tracker.empty": { ar: "لا توجد طلبات حالياً.", en: "No active requests yet.", fr: "Aucune demande en cours.", tr: "Henüz aktif talep yok." },
  "tracker.received": { ar: "تم الاستلام", en: "Received", fr: "Reçu", tr: "Alındı" },
  "tracker.in_progress": { ar: "قيد التجهيز", en: "Preparing", fr: "En préparation", tr: "Hazırlanıyor" },
  "tracker.ready_for_delivery": { ar: "جاهز للتوصيل", en: "Ready for Delivery", fr: "Prêt à livrer", tr: "Teslimata hazır" },
  "tracker.on_the_way": { ar: "في الطريق", en: "On the way", fr: "En route", tr: "Yolda" },
  "tracker.completed": { ar: "مكتمل", en: "Delivered", fr: "Livré", tr: "Tamamlandı" },
  "tracker.approved": { ar: "تمت الموافقة", en: "Approved", fr: "Approuvé", tr: "Onaylandı" },
  "tracker.declined": { ar: "معتذر عنه", en: "Declined", fr: "Refusé", tr: "Reddedildi" },
  "tracker.activeSection": { ar: "طلبات جارية", en: "In Progress", fr: "En cours", tr: "Devam edenler" },
  "tracker.completedSection": { ar: "الطلبات المكتملة", en: "Completed", fr: "Terminées", tr: "Tamamlananlar" },
  "tracker.allCompleted": { ar: "جميع طلباتك مكتملة", en: "All requests completed", fr: "Toutes vos demandes sont terminées", tr: "Tüm talepleriniz tamamlandı" },
  "tracker.allDoneShort": { ar: "مكتمل", en: "All done", fr: "Terminé", tr: "Tamam" },
  "tracker.deliveredAt": { ar: "تم الإنهاء", en: "Finished", fr: "Terminé", tr: "Tamamlandı" },
  "tracker.allStagesDone": { ar: "اكتملت جميع المراحل بنجاح", en: "All stages completed", fr: "Toutes les étapes terminées", tr: "Tüm aşamalar tamamlandı" },

  // Quick Requests, DND & Maintenance
  "requests.dndTitle": { ar: "عدم الإزعاج (DND)", en: "Do Not Disturb", fr: "Ne pas déranger", tr: "Rahatsız etmeyin" },
  "requests.dndOnToast": { ar: "تم تفعيل عدم الإزعاج", en: "Do Not Disturb enabled", fr: "Mode Ne pas déranger activé", tr: "Rahatsız etmeyin açıldı" },
  "requests.dndOffToast": { ar: "تم إيقاف عدم الإزعاج", en: "Do Not Disturb disabled", fr: "Mode Ne pas déranger désactivé", tr: "Rahatsız etmeyin kapatıldı" },
  "requests.quickTitle": { ar: "طلبات سريعة", en: "Quick Requests", fr: "Demandes rapides", tr: "Hızlı talepler" },
  "requests.maintTitle": { ar: "بلاغ صيانة", en: "Maintenance Ticket", fr: "Signaler une panne", tr: "Teknik arıza bildir" },
  "requests.maintPlaceholder": { ar: "صف المشكلة باختصار...", en: "Describe the issue briefly...", fr: "Décrivez brièvement le souci...", tr: "Sorunu kısaca açıklayın..." },
  "requests.maintSubmit": { ar: "إرسال البلاغ", en: "Submit Ticket", fr: "Envoyer", tr: "Gönder" },
  "requests.attachPhoto": { ar: "إرفاق صورة", en: "Attach Photo", fr: "Joindre photo", tr: "Fotoğraf ekle" },
  "requests.sentTo": { ar: "تم الإرسال إلى", en: "Sent to", fr: "Envoyé à", tr: "İletildi:" },

  // Dining, Buffet & Cart
  "dining.addToCart": { ar: "أضف", en: "Add", fr: "Ajouter", tr: "Ekle" },
  "dining.outOfStock": { ar: "نفذ من المخزون", en: "Out of stock", fr: "Rupture de stock", tr: "Tükendi" },
  "dining.buffetPaused": { ar: "البوفيه مغلق حالياً", en: "Buffet currently paused", fr: "Buffet momentanément fermé", tr: "Büfe şu an kapalı" },
  "dining.viewCart": { ar: "السلة", en: "View Cart", fr: "Panier", tr: "Sepeti gör" },
  "dining.reviewOrder": { ar: "مراجعة الطلب", en: "Review Order", fr: "Vérifier la commande", tr: "Siparişi onayla" },
  "dining.placeOrder": { ar: "تأكيد وإرسال الطلب", en: "Send Order to Room", fr: "Confirmer la commande", tr: "Siparişi gönder" },
  "dining.itemNotePlaceholder": { ar: "ملاحظة (مثال: بدون ثلج)", en: "Note (e.g. No ice)", fr: "Note (ex: sans glaçons)", tr: "Not (örn: buzsuz)" },
  "dining.fakeOrderWarning": { ar: "تُضاف قيمة الطلب تلقائياً إلى فاتورة غرفتك عند التأكيد.", en: "Confirmed orders are added directly to your room bill.", fr: "Les commandes confirmées sont ajoutées à la note de votre chambre.", tr: "Onaylanan siparişler oda hesabınıza eklenir." },
  "dining.fakeOrderAck": { ar: "أؤكد الطلب", en: "Confirm order", fr: "Confirmer la commande", tr: "Siparişi onayla" },
  "dining.orderSent": { ar: "وصل طلبك إلى المطبخ والبوفيه", en: "Order sent to Kitchen & Buffet", fr: "Commande transmise en cuisine", tr: "Sipariş mutfağa iletildi" },
  "dining.buffetTable": { ar: "طاولة في البوفيه", en: "Buffet Table", fr: "Table au buffet", tr: "Büfe masası" },
  "dining.buffetRoom": { ar: "توصيل للغرفة", en: "In-Room Tray", fr: "Plateau en chambre", tr: "Odaya servis" },
  "dining.buffetTitle": { ar: "حجز البوفيه والإفطار", en: "Breakfast & Buffet Booking", fr: "Réservation petit-déjeuner", tr: "Kahvaltı ve büfe seçimi" },
  "dining.addBuffetToCart": { ar: "أضف البوفيه للسلة", en: "Add Buffet to Cart", fr: "Ajouter au panier", tr: "Büfeyi sepete ekle" },

  // Upsells
  "upsells.title": { ar: "تمديد الإقامة والخدمات", en: "Extensions & Services", fr: "Extensions et services", tr: "Uzatma ve hizmetler" },
  "upsells.requestBtn": { ar: "طلب", en: "Request", fr: "Demander", tr: "Talep et" },

  // Concierge, Prayer & Qibla
  "concierge.breakfast": { ar: "الإفطار والبوفيه", en: "Breakfast & Buffet", fr: "Petit-déjeuner & Buffet", tr: "Kahvaltı & Büfe" },
  "concierge.events": { ar: "فعاليات الفندق", en: "Hotel Events", fr: "Événements", tr: "Etkinlikler" },
  "concierge.reserve": { ar: "حجز مقعد", en: "Reserve", fr: "Réserver", tr: "Yer ayırt" },
  "concierge.booked": { ar: "محجوز", en: "Booked", fr: "Réservé", tr: "Rezerve" },
  "concierge.faq": { ar: "الأسئلة الشائعة", en: "FAQ", fr: "Questions fréquentes", tr: "Sıkça sorulanlar" },
  "concierge.prayerQibla": { ar: "الصلاة واتجاه القبلة", en: "Prayer Times & Qibla", fr: "Prières & Qibla", tr: "Namaz & Kıble" },
  "concierge.cityGuide": { ar: "دليل المدينة", en: "City Guide", fr: "Guide de la ville", tr: "Şehir rehberi" },
  "concierge.featuredPartner": { ar: "شريك مميز", en: "Partner", fr: "Partenaire", tr: "Partner" },
  "concierge.directions": { ar: "الاتجاهات", en: "Directions", fr: "Itinéraire", tr: "Yol tarifi" },
  "concierge.bookRide": { ar: "سيارة", en: "Ride", fr: "Trajet", tr: "Araç" },
  "concierge.googleVisit": { ar: "صفحة الفندق على Google", en: "Visit Hotel on Google", fr: "Voir l'hôtel sur Google", tr: "Google'da oteli gör" },

  "prayer.fajr": { ar: "الفجر", en: "Fajr", fr: "Fajr", tr: "İmsak" },
  "prayer.dhuhr": { ar: "الظهر", en: "Dhuhr", fr: "Dhuhr", tr: "Öğle" },
  "prayer.asr": { ar: "العصر", en: "Asr", fr: "Asr", tr: "İkindi" },
  "prayer.maghrib": { ar: "المغرب", en: "Maghrib", fr: "Maghrib", tr: "Akşam" },
  "prayer.isha": { ar: "العشاء", en: "Isha", fr: "Isha", tr: "Yatsı" },
  "prayer.nextPrayer": { ar: "الصلاة القادمة", en: "Next", fr: "Prochaine", tr: "Sonraki" },
  "prayer.useGps": { ar: "موقعي", en: "My GPS", fr: "Mon GPS", tr: "Konumum" },
  "prayer.gpsActive": { ar: "GPS نشط", en: "GPS Active", fr: "GPS actif", tr: "GPS aktif" },
  "prayer.enableCompass": { ar: "البوصلة", en: "Compass", fr: "Boussole", tr: "Pusula" },
  "prayer.liveSensor": { ar: "الحساس يعمل", en: "Live", fr: "Actif", tr: "Canlı" },
  "prayer.sourceLive": { ar: "مباشر (أم القرى)", en: "Live API", fr: "API en direct", tr: "Canlı API" },
  "prayer.sourceAstro": { ar: "حساب فلكي دقيق", en: "Astronomical", fr: "Calcul précis", tr: "Astronomik" },
  "prayer.noSensorNote": { ar: "هذا الجهاز لا يحتوي على حساس بوصلة مغناطيسية؛ الزاوية المعروضة هي الاتجاه الحقيقي من الشمال.", en: "No compass sensor detected on this device; the angle shown is true bearing from North.", fr: "Aucun capteur magnétique détecté ; l'angle affiché indique le nord réel.", tr: "Bu cihazda pusula sensörü bulunamadı; gösterilen açı gerçek kuzey yönüdür." },
  "prayer.sensorDenied": { ar: "تم رفض إذن حساس الاتجاه في المتصفح.", en: "Orientation sensor permission was denied.", fr: "Autorisation du capteur refusée.", tr: "Yön sensörü izni reddedildi." },
  "prayer.gpsError": { ar: "تعذّر الوصول إلى موقعك الحالي؛ تُستخدم إحداثيات الفندق.", en: "Unable to read GPS; using hotel coordinates.", fr: "GPS indisponible ; coordonnées de l'hôtel utilisées.", tr: "Konum alınamadı; otel konumu kullanılıyor." },
  "prayer.aligned": { ar: "أنت الآن متجه نحو القبلة", en: "Aligned with the Qibla", fr: "Aligné vers la Qibla", tr: "Kıble yönündesiniz" },

  // Support & Security / Rate Limit
  "support.title": { ar: "تواصل مع الاستقبال", en: "Reception Support", fr: "Support réception", tr: "Resepsiyon desteği" },
  "support.call": { ar: "اتصال", en: "Call", fr: "Appeler", tr: "Ara" },
  "support.whatsapp": { ar: "واتساب", en: "WhatsApp", fr: "WhatsApp", tr: "WhatsApp" },
  "support.sendMessage": { ar: "إرسال رسالة", en: "Send Message", fr: "Envoyer", tr: "Mesaj gönder" },
  "support.placeholder": { ar: "اكتب رسالتك للاستقبال...", en: "Write to reception...", fr: "Écrivez à la réception...", tr: "Resepsiyona yazın..." },
  "support.sent": { ar: "تم إرسال رسالتك للاستقبال", en: "Delivered to Reception", fr: "Message envoyé", tr: "Resepsiyona iletildi" },

  "security.rateBurst": { ar: "تم إرسال عدة طلبات بسرعة. انتظر {s} ثانية قبل الطلب التالي.", en: "Too many requests in a short time. Wait {s}s before trying again.", fr: "Trop de demandes rapides. Patientez {s}s.", tr: "Çok hızlı talep gönderildi. {s} sn bekleyin." },
  "security.rateDuplicate": { ar: "تم إرسال نفس الطلب للتو. انتظر {s} ثانية.", en: "Duplicate request detected. Wait {s}s.", fr: "Demande déjà envoyée. Patientez {s}s.", tr: "Aynı talep az önce gönderildi. {s} sn bekleyin." },
  "security.outOfStock": { ar: "عذراً، أحد الأصناف نفذ من المخزون للتو.", en: "Sorry, an item just went out of stock.", fr: "Désolé, un article est en rupture.", tr: "Üzgünüz, bir ürün az önce tükendi." },
  "security.pinTitle": { ar: "تأكيد رمز الغرفة", en: "Verify Room PIN", fr: "Vérifier le code PIN", tr: "Oda PIN doğrulama" },
  "security.pinWrong": { ar: "الرمز غير صحيح.", en: "Incorrect PIN.", fr: "Code incorrect.", tr: "Hatalı PIN." },
  "security.lockedOut": { ar: "تم قفل المحاولات مؤقتاً. حاول بعد {s} ثانية.", en: "Temporarily locked due to failed attempts. Retry in {s}s.", fr: "Verrouillé temporairement. Réessayez dans {s}s.", tr: "Çok fazla hatalı deneme. {s} sn sonra deneyin." },

  // Admin Dashboard
  "admin.title": { ar: "عمليات الفندق", en: "Hotel Operations" },
  "admin.tabOverview": { ar: "مركز المدير", en: "Manager Hub" },
  "admin.tabQrStudio": { ar: "مركز QR والطباعة", en: "QR Print Studio" },
  "admin.tabRequests": { ar: "الطلبات الحية", en: "Live Requests" },
  "admin.tabKitchenStock": { ar: "مخزون المطبخ", en: "Kitchen Stock" },
  "admin.tabRooms": { ar: "شبكة الغرف", en: "Room Grid" },
  "admin.tabCms": { ar: "التصميم والمحتوى", en: "Design & CMS" },
  "admin.tabAnalytics": { ar: "التحليلات", en: "Analytics" },
  "admin.tabWebsite": { ar: "الموقع والحجز", en: "Website & Booking" },
  "admin.lockedBadge": { ar: "وحدة إضافية — تواصل مع مالك المنصة للتفعيل", en: "Add-on Module — Contact Platform Owner to Activate" },
  "admin.slaEscalated": { ar: "تجاوز SLA", en: "SLA Escalated" },

  // Room statuses
  "status.available": { ar: "متاحة", en: "Available" },
  "status.occupied": { ar: "مشغولة", en: "Occupied" },
  "status.pending_payment": { ar: "بانتظار الدفع", en: "Pending Payment" },
  "status.needs_cleaning": { ar: "تحتاج تنظيف", en: "Needs Cleaning" },
  "status.do_not_disturb": { ar: "عدم الإزعاج", en: "Do Not Disturb" },
  "status.under_maintenance": { ar: "تحت الصيانة", en: "Under Maintenance" },

  // Live Supabase Guest Portal & Direct Booking (Phase 2A)
  "supabase.loadingCatalog": {
    ar: "جارٍ تحميل بيانات الفندق...",
    en: "Loading hotel details...",
    fr: "Chargement des informations...",
    tr: "Otel bilgileri yükleniyor...",
  },
  "supabase.catalogErrorTitle": {
    ar: "تعذّر الاتصال بخادم الفندق",
    en: "Unable to Reach Hotel Server",
    fr: "Connexion au serveur impossible",
    tr: "Otel sunucusuna bağlanılamadı",
  },
  "supabase.catalogErrorDesc": {
    ar: "يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.",
    en: "Please check your internet connection and try again.",
    fr: "Veuillez vérifier votre connexion Internet et réessayer.",
    tr: "Lütfen internet bağlantınızı kontrol edip tekrar deneyin.",
  },
  "supabase.retry": {
    ar: "إعادة المحاولة",
    en: "Retry",
    fr: "Réessayer",
    tr: "Tekrar dene",
  },
  "guest.pinGateTitle": {
    ar: "بوابة النزلاء الآمنة",
    en: "Secure Guest Portal",
    fr: "Portail client sécurisé",
    tr: "Güvenli misafir portalı",
  },
  "guest.pinGateSubtitle": {
    ar: "أدخل رمز الدخول (PIN) الخاص بغرفتك أو امسح رمز QR من داخل الجناح للمتابعة.",
    en: "Enter your room PIN or scan the in-suite QR code to continue.",
    fr: "Saisissez le code PIN de la chambre ou scannez le QR code pour continuer.",
    tr: "Devam etmek için oda PIN kodunuzu girin veya oda içi QR kodu tarayın.",
  },
  "guest.pinGateBtn": {
    ar: "إدخال رمز الغرفة",
    en: "Enter Room PIN",
    fr: "Saisir le code PIN",
    tr: "Oda PIN kodunu gir",
  },
  "guest.verifyingSession": {
    ar: "جارٍ التحقق من جلسة الإقامة...",
    en: "Verifying stay session...",
    fr: "Vérification de votre séjour...",
    tr: "Konaklama oturumu doğrulanıyor...",
  },
  "guest.sessionExpired": {
    ar: "انتهت صلاحية الجلسة أو تم تسجيل المغادرة — يرجى إدخال رمز الغرفة أو التواصل مع الاستقبال.",
    en: "Session expired or checked out — please enter your room PIN or contact Reception.",
    fr: "Session expirée ou départ effectué — saisissez votre PIN ou contactez la réception.",
    tr: "Oturum süresi doldu veya çıkış yapıldı — lütfen PIN girin veya resepsiyona başvurun.",
  },
  "guest.pinLocked": {
    ar: "تم قفل رمز الغرفة لمدة 15 دقيقة بسبب محاولات خاطئة متكررة.",
    en: "Room PIN is locked for 15 minutes due to repeated failed attempts.",
    fr: "Le code PIN est verrouillé pendant 15 minutes suite à trop de tentatives.",
    tr: "Tekrarlanan hatalı denemeler nedeniyle oda PIN kodu 15 dakika kilitlendi.",
  },
  "guest.pinWrongRemaining": {
    ar: "الرمز غير صحيح. المحاولات المتبقية: {n}",
    en: "Incorrect PIN. Attempts remaining: {n}",
    fr: "Code incorrect. Tentatives restantes : {n}",
    tr: "Hatalı PIN. Kalan deneme hakkı: {n}",
  },
  "guest.noActiveStay": {
    ar: "لا توجد إقامة نشطة لهذه الغرفة حالياً. يرجى مراجعة الاستقبال.",
    en: "No active stay session for this room. Please contact Reception.",
    fr: "Aucun séjour actif pour cette chambre. Contactez la réception.",
    tr: "Bu oda için aktif konaklama bulunmuyor. Lütfen resepsiyona başvurun.",
  },
  "guest.uploadingPhoto": {
    ar: "جارٍ رفع الصورة بأمان...",
    en: "Uploading photo securely...",
    fr: "Téléversement sécurisé de la photo...",
    tr: "Fotoğraf güvenle yükleniyor...",
  },
  "guest.photoTooLarge": {
    ar: "حجم الصورة يتجاوز الحد المسموح به (5 ميجابايت).",
    en: "Photo size exceeds the 5 MB limit.",
    fr: "La taille de la photo dépasse la limite de 5 Mo.",
    tr: "Fotoğraf boyutu 5 MB sınırını aşıyor.",
  },
  "guest.photoUploadFailed": {
    ar: "تعذّر رفع الصورة. يرجى المحاولة مرة أخرى أو إرسال البلاغ بدون صورة.",
    en: "Photo upload failed. Please retry or submit the ticket without a photo.",
    fr: "Échec du téléversement. Réessayez ou envoyez sans photo.",
    tr: "Fotoğraf yüklenemedi. Tekrar deneyin veya fotoğrafsız gönderin.",
  },
  "guest.requestFailed": {
    ar: "تعذّر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى.",
    en: "Could not submit your request right now. Please try again.",
    fr: "Impossible d'envoyer la demande. Veuillez réessayer.",
    tr: "Talebiniz şu an gönderilemedi. Lütfen tekrar deneyin.",
  },
  "guest.dndFailed": {
    ar: "تعذّر تحديث حالة عدم الإزعاج. يرجى المحاولة مرة أخرى.",
    en: "Could not update Do Not Disturb status. Please try again.",
    fr: "Impossible de mettre à jour le mode Ne pas déranger.",
    tr: "Rahatsız etmeyin durumu güncellenemedi. Lütfen tekrar deneyin.",
  },
  "guest.rateLimitGeneric": {
    ar: "تم إرسال عدة طلبات بسرعة. يرجى الانتظار قليلاً قبل المحاولة مجدداً.",
    en: "Too many requests sent quickly. Please wait a moment before retrying.",
    fr: "Trop de demandes rapides. Veuillez patienter un instant.",
    tr: "Çok hızlı talep gönderildi. Lütfen biraz bekleyip tekrar deneyin.",
  },
  "booking.pendingNotice": {
    ar: "تم تسجيل طلب الحجز بحالة «بانتظار الدفع والتأكيد» — سيتواصل معك فريق الاستقبال لإتمام الدفع وتخصيص الغرفة.",
    en: "Your booking request is recorded as pending payment & confirmation — our Reception team will finalize payment and room assignment.",
    fr: "Votre demande est enregistrée en attente de paiement et confirmation — la réception finalisera la réservation.",
    tr: "Rezervasyon talebiniz ödeme ve onay bekliyor olarak kaydedildi — resepsiyon ekibimiz işlemi tamamlayacaktır.",
  },
  "booking.disabledError": {
    ar: "الحجز المباشر غير مفعّل حالياً لهذا الفندق.",
    en: "Direct online booking is currently disabled for this hotel.",
    fr: "La réservation directe en ligne est désactivée pour cet hôtel.",
    tr: "Bu otel için doğrudan çevrimiçi rezervasyon şu anda kapalı.",
  },
  "booking.overlapError": {
    ar: "التواريخ المختارة غير متاحة حالياً. يرجى اختيار تواريخ أخرى.",
    en: "The selected dates are unavailable. Please choose different dates.",
    fr: "Ces dates ne sont pas disponibles. Veuillez en choisir d'autres.",
    tr: "Seçilen tarihler uygun değil. Lütfen farklı tarihler seçin.",
  },
  "booking.invalidGuestsError": {
    ar: "عدد الضيوف يتجاوز السعة المسموح بها لهذا الجناح.",
    en: "Guest count exceeds this suite's capacity.",
    fr: "Le nombre de voyageurs dépasse la capacité de la suite.",
    tr: "Misafir sayısı bu süitin kapasitesini aşıyor.",
  },
  "booking.genericError": {
    ar: "تعذّر إتمام الحجز حالياً. يرجى المحاولة مرة أخرى.",
    en: "Unable to complete your booking right now. Please try again.",
    fr: "Impossible de finaliser la réservation. Veuillez réessayer.",
    tr: "Rezervasyon şu anda tamamlanamadı. Lütfen tekrar deneyin.",
  },
  "booking.livePricingNote": {
    ar: "يُحتسب السعر النهائي وتأكيد التوفر تلقائياً عبر خادم الفندق",
    en: "Final pricing and availability are confirmed by the hotel server",
    fr: "Le tarif final et la disponibilité sont confirmés par le serveur",
    tr: "Son fiyat ve müsaitlik otel sunucusu tarafından onaylanır",
  },
};
