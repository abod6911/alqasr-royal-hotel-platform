import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  BedDouble,
  ChefHat,
  ChevronDown,
  ChevronUp,
  ConciergeBell,
  Globe,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { useFeatureFlags } from "../contexts/FeatureFlagsContext";
import { useHotelStore } from "../contexts/HotelStoreContext";
import { useLanguage } from "../contexts/LanguageContext";

export function DemoSwitcherBar() {
  const { flags } = useFeatureFlags();
  const { dataMode } = useHotelStore();
  const { lang } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(true);

  if (
    !import.meta.env?.DEV ||
    dataMode === "supabase" ||
    !flags.enableDemoBar ||
    location.pathname.startsWith("/room/")
  ) {
    return null;
  }

  const isAr = lang === "ar";
  const path = location.pathname;

  const items = [
    {
      id: "guest",
      to: "/room/204",
      active: path.startsWith("/room/"),
      icon: BedDouble,
      label: isAr ? "بوابة النزيل (204)" : "Guest View (Room 204)",
    },
    {
      id: "admin",
      to: "/admin",
      active: path.startsWith("/admin"),
      icon: LayoutDashboard,
      label: isAr ? "لوحة المدير" : "Manager Admin",
    },
    {
      id: "kitchen",
      to: "/kitchen",
      active: path.startsWith("/kitchen"),
      icon: ChefHat,
      label: isAr ? "المطبخ" : "Kitchen",
    },
    {
      id: "room_service",
      to: "/room-service",
      active: path.startsWith("/room-service"),
      icon: ConciergeBell,
      label: isAr ? "خدمة الغرف" : "Room Service",
    },
    {
      id: "super",
      to: "/super-admin",
      active: path.startsWith("/super-admin"),
      icon: ShieldCheck,
      label: isAr ? "السوبر أدمن (الميزات)" : "Super Admin (Flags)",
    },
    {
      id: "public",
      to: "/",
      active: path === "/",
      icon: Globe,
      label: isAr ? "الموقع العام" : "Public Website",
      badge: flags.enablePublicBookingWebsite ? "open" : "locked",
    },
  ];

  if (collapsed) {
    return (
      <div className="print-hidden fixed bottom-3 end-3 z-50">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="surface-glass flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-lg transition hover:scale-[1.02]"
        >
          <span>{isAr ? "شريط التجربة" : "Demo Switcher"}</span>
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="print-hidden pointer-events-none fixed inset-x-0 bottom-2.5 z-50 flex justify-center px-3">
      <div className="surface-glass pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full border px-2.5 py-1.5 shadow-[var(--shadow-float)]">
        <span className="hidden items-center gap-1.5 px-2 text-[11px] font-semibold tracking-wide text-[var(--text-muted)] uppercase sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {isAr ? "وضع العرض" : "Demo"}
        </span>

        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.to)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                item.active
                  ? "btn-primary shadow-sm"
                  : "text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              {item.badge === "locked" && (
                <Lock className="h-3 w-3 text-amber-500" />
              )}
              {item.badge === "open" && (
                <Unlock className="h-3 w-3 text-emerald-500" />
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Collapse demo bar"
          className="ms-1 rounded-full p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
