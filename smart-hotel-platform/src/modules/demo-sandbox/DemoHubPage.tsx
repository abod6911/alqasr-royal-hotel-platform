import { Link } from "react-router-dom";
import {
  ArrowRight,
  BedDouble,
  Bell,
  ChefHat,
  Columns2,
  ConciergeBell,
  Globe,
  LayoutDashboard,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";

const PORTAL_CARDS = [
  {
    to: "/demo/room/204",
    icon: BedDouble,
    badgeAr: "تجربة النزيل",
    badgeEn: "Guest App",
    titleAr: "بوابة النزيل (غرفة #204)",
    titleEn: "Guest Room Portal (#204)",
    descAr: "اطلب طعاماً أو بوفيه إفطار، مياه، تنظيف، صيانة، واي فاي، وتتبع الوقت المتبقي ETA.",
    descEn: "Order dining/buffet, amenities, maintenance, Wi-Fi QR & track live ETA.",
    iconClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  },
  {
    to: "/demo/admin",
    icon: LayoutDashboard,
    badgeAr: "إدارة كاملة",
    badgeEn: "Management",
    titleAr: "لوحة مدير الفندق",
    titleEn: "Hotel Manager Hub",
    descAr: "نظرة شاملة على كل الأقسام، استوديو QR للطباعة، شبكة الغرف، التحليلات وCMS.",
    descEn: "Executive overview, QR Print Studio, room grid, analytics & CMS.",
    iconClass: "bg-[var(--accent-soft)] text-[var(--accent-gold)]",
  },
  {
    to: "/demo/kitchen",
    icon: ChefHat,
    badgeAr: "قسم معزول",
    badgeEn: "Isolated Portal",
    titleAr: "المطبخ والبوفيه",
    titleEn: "Kitchen & Buffet",
    descAr: "استقبل طلبات الطعام فوراً، غيّر حالة التحضير، وأدر توفر الأطباق (Out of Stock).",
    descEn: "Receive live food orders, manage prep queue & toggle dish stock.",
    iconClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  },
  {
    to: "/demo/room-service",
    icon: ConciergeBell,
    badgeAr: "توصيل مباشر",
    badgeEn: "Delivery",
    titleAr: "خدمة الغرف",
    titleEn: "Room Service",
    descAr: "استلم الطلبات الجاهزة من المطبخ والطلبات المباشرة وحدّث «في الطريق / تم التسليم».",
    descEn: "Pick up ready kitchen orders & direct requests with live status updates.",
    iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
  {
    to: "/demo/reception",
    icon: Bell,
    badgeAr: "الاستقبال",
    badgeEn: "Front Desk",
    titleAr: "الاستقبال والكونسيرج",
    titleEn: "Reception & Concierge",
    descAr: "طلبات الترقيات والمغادرة المتأخرة، إشعارات عدم الإزعاج DND، وحالة الغرف.",
    descEn: "Approve upsells, late checkouts, DND status & front-desk queue.",
    iconClass: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  },
  {
    to: "/demo/housekeeping",
    icon: Sparkles,
    badgeAr: "التنظيف",
    badgeEn: "Rooms Care",
    titleAr: "التدبير المنزلي",
    titleEn: "Housekeeping",
    descAr: "طلبات التنظيف والوسائد والمناشف وتحديث جاهزية الغرف بلمسة واحدة.",
    descEn: "Cleaning, pillows, towels & instant room readiness updates.",
    iconClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  },
  {
    to: "/demo/maintenance",
    icon: Wrench,
    badgeAr: "الصيانة",
    badgeEn: "Engineering",
    titleAr: "فريق الصيانة",
    titleEn: "Maintenance",
    descAr: "بلاغات التكييف والإضاءة والسباكة مع معاينة صور الأعطال المرفقة.",
    descEn: "AC, lighting & plumbing tickets with attached issue photos.",
    iconClass: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  },
  {
    to: "/demo/website",
    icon: Globe,
    badgeAr: "إضافة 360°",
    badgeEn: "Add-On 360°",
    titleAr: "الموقع العام والحجز المباشر",
    titleEn: "Public Website & 360° Booking",
    descAr: "استعرض الأجنحة بجولة 360° وجرّب الحجز المباشر مع كود الخصم ROYAL15.",
    descEn: "Explore 360° room tours & try direct booking with promo ROYAL15.",
    iconClass: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
  },
  {
    to: "/demo/super-admin",
    icon: ShieldCheck,
    badgeAr: "SaaS",
    badgeEn: "Feature Flags",
    titleAr: "مالك المنصة (Super Admin)",
    titleEn: "Platform Super Admin",
    descAr: "فعّل أو اقفل وحدات الموقع العام والترقيات والترجمة بضغطة زر.",
    descEn: "Toggle SaaS add-on modules and platform feature flags live.",
    iconClass: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  },
];

export function DemoHubPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6">
      {/* Hero Banner */}
      <section className="surface-card squircle-lg relative overflow-hidden p-6 sm:p-10">
        <div className="pointer-events-none absolute -end-20 -top-20 h-64 w-64 rounded-full bg-[var(--accent-gold)]/12 blur-3xl" />
        <div className="relative space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-gold)]/35 bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-bold text-[var(--accent-gold)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {isAr
                ? "بيئة تجريبية معزولة داخل المتصفح — لا تؤثر على بيانات الفندق الحقيقية"
                : "Isolated in-browser sandbox — never touches live hotel database"}
            </span>
          </span>

          <h1 className="max-w-3xl text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            {isAr
              ? "جرّب المنصة الفندقية الذكية كاملةً بدون تسجيل دخول"
              : "Experience the Full Smart Hotel Platform — Zero Login Required"}
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {isAr
              ? "مصمم خصيصاً لعرض الفكرة أمام ملاك الفنادق والشقق المفروشة: أرسل طلباً من جوال النزيل وشاهده يصل فوراً لشاشة المطبخ والمدير مع تتبّع حي للوقت المتبقي (ETA)."
              : "Built for live hotel demos: submit an order from the guest phone and watch it arrive instantly in Kitchen & Admin with a ticking live ETA countdown."}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/demo/split"
              className="btn-primary inline-flex items-center gap-2 rounded-[14px] px-5 py-3 text-sm font-bold shadow-md"
            >
              <Columns2 className="h-4 w-4" />
              <span>
                {isAr
                  ? "ابدأ العرض المزدوج (جوال + لوحة الفندق معاً)"
                  : "Launch Split-Screen Live Demo"}
              </span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>

            <Link
              to="/demo/room/204"
              className="inline-flex items-center gap-2 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)]"
            >
              <BedDouble className="h-4 w-4 text-[var(--accent-gold)]" />
              <span>{isAr ? "دخول فوري لغرفة النزيل #204" : "Open Guest Room #204"}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 3-Step Pitch Guide */}
      <section className="grid gap-3 md:grid-cols-3">
        {[
          {
            num: "01",
            titleAr: "اطلب من جوال النزيل #204",
            titleEn: "Order from Guest Phone #204",
            descAr: "افتح العرض المزدوج وأرسل طلب طعام، ماء، أو بلاغ صيانة من شاشة الجوال.",
            descEn: "Open Split View and send a dining, water, or maintenance ticket.",
          },
          {
            num: "02",
            titleAr: "شاهد الوصول اللحظي للفريق",
            titleEn: "Watch Instant Staff Arrival",
            descAr: "يظهر الطلب فوراً على لوحة المدير والمطبخ وخدمة الغرف بدون أي تحديث للصفحة.",
            descEn: "The order appears live in Admin, Kitchen & Room Service without refresh.",
          },
          {
            num: "03",
            titleAr: "حدّث الحالة وتابع العدّاد الحي",
            titleEn: "Update Status & Live ETA",
            descAr: "انقل الطلب من «قيد التحضير» إلى «في الطريق» وشاهد العدّ التنازلي ETA على جوال النزيل.",
            descEn: "Move the order to 'On the Way' and see the guest's ETA countdown update.",
          },
        ].map((step) => (
          <div key={step.num} className="surface-card squircle-card flex gap-3.5 p-4">
            <span className="font-editorial text-2xl font-bold text-[var(--accent-gold)]">
              {step.num}
            </span>
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {isAr ? step.titleAr : step.titleEn}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {isAr ? step.descAr : step.descEn}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* All 9 Portals Grid */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          {isAr ? "جميع بوابات ومزايا المنصة (9 وحدات)" : "All 9 Platform Portals & Modules"}
        </h2>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {PORTAL_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className="surface-card squircle-card group flex flex-col justify-between gap-3 p-5 transition hover:border-[var(--accent-gold)]/55"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-[14px] ${card.iconClass}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                      {isAr ? card.badgeAr : card.badgeEn}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {isAr ? card.titleAr : card.titleEn}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {isAr ? card.descAr : card.descEn}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-gold)]">
                  <span>{isAr ? "فتح وتجربة" : "Open & Try"}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
