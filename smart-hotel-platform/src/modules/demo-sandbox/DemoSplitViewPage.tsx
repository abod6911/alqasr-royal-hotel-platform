import { useState } from "react";
import {
  BedDouble,
  Bell,
  ChefHat,
  ConciergeBell,
  LayoutDashboard,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";

const ROOM_OPTIONS = ["102", "204", "303"];

const STAFF_OPTIONS = [
  { key: "admin", path: "/demo/admin", icon: LayoutDashboard, ar: "المدير", en: "Admin" },
  { key: "kitchen", path: "/demo/kitchen", icon: ChefHat, ar: "المطبخ", en: "Kitchen" },
  { key: "room_service", path: "/demo/room-service", icon: ConciergeBell, ar: "خدمة الغرف", en: "Room Svc" },
  { key: "reception", path: "/demo/reception", icon: Bell, ar: "الاستقبال", en: "Reception" },
  { key: "housekeeping", path: "/demo/housekeeping", icon: Sparkles, ar: "التدبير", en: "Housekeeping" },
  { key: "maintenance", path: "/demo/maintenance", icon: Wrench, ar: "الصيانة", en: "Maintenance" },
  { key: "super_admin", path: "/demo/super-admin", icon: ShieldCheck, ar: "السوبر أدمن", en: "Super Admin" },
];

export function DemoSplitViewPage() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const [roomNumber, setRoomNumber] = useState("204");
  const [staffPath, setStaffPath] = useState("/demo/admin");
  const [mobilePane, setMobilePane] = useState<"guest" | "staff">("guest");

  return (
    <div className="mx-auto flex h-[calc(100dvh-56px)] max-w-[1680px] flex-col gap-3 p-3 sm:p-4">
      {/* Mobile Pane Toggle */}
      <div className="flex gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane("guest")}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[12px] py-2 text-xs font-bold ${
            mobilePane === "guest" ? "btn-primary" : "surface-card text-[var(--text-secondary)]"
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>{isAr ? `جوال النزيل #${roomNumber}` : `Guest #${roomNumber}`}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("staff")}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[12px] py-2 text-xs font-bold ${
            mobilePane === "staff" ? "btn-primary" : "surface-card text-[var(--text-secondary)]"
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5" />
          <span>{isAr ? "شاشة الفندق" : "Staff Screen"}</span>
        </button>
      </div>

      {/* Split Workspace */}
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[400px_1fr]">
        {/* Phone Frame: Guest Portal */}
        <section
          className={`flex min-h-0 flex-col gap-2 ${
            mobilePane === "guest" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
              <BedDouble className="h-4 w-4 text-[var(--accent-gold)]" />
              <span>{isAr ? "جوال النزيل" : "Guest Phone"}</span>
            </div>
            <div className="flex items-center gap-1">
              {ROOM_OPTIONS.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRoomNumber(num)}
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold transition ${
                    roomNumber === num
                      ? "btn-primary"
                      : "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  #{num}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[32px] border-[6px] border-zinc-900 bg-[var(--bg-canvas)] shadow-2xl dark:border-zinc-700">
            <iframe
              key={roomNumber}
              src={`/demo/room/${roomNumber}?embed=1`}
              title={`Guest Portal Demo Room ${roomNumber}`}
              className="h-full w-full flex-1 border-0 bg-[var(--bg-canvas)]"
            />
          </div>
        </section>

        {/* Staff Frame: Operations & Management */}
        <section
          className={`flex min-h-0 flex-col gap-2 ${
            mobilePane === "staff" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
              <LayoutDashboard className="h-4 w-4 text-[var(--accent-gold)]" />
              <span>{isAr ? "لوحة الفندق والأقسام (مزامنة فورية)" : "Hotel Operations (Live Sync)"}</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {STAFF_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = staffPath === opt.path;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStaffPath(opt.path)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "btn-primary"
                        : "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{isAr ? opt.ar : opt.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="surface-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[var(--border-strong)] shadow-xl">
            <iframe
              key={staffPath}
              src={`${staffPath}?embed=1`}
              title="Hotel Staff Portal Demo"
              className="h-full w-full flex-1 border-0 bg-[var(--bg-canvas)]"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
