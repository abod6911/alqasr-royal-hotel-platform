import type { GuestRequest, StaffRole } from "../types/hotel";

export type AdminTab =
  | "overview"
  | "requests"
  | "qr_studio"
  | "kitchen_stock"
  | "rooms"
  | "cms"
  | "analytics"
  | "website";

export interface StaffRoleConfig {
  key: StaffRole;
  route: string;
  ar: string;
  en: string;
  subtitleAr: string;
  subtitleEn: string;
  badgeBgClass: string;
  accentTextClass: string;
  allowedTabs: AdminTab[];
  canViewAllDepartments: boolean;
  showFinancialAmounts: boolean;
  demoPin: string;
}

export const STAFF_ROLE_ORDER: StaffRole[] = [
  "manager",
  "kitchen",
  "room_service",
  "reception",
  "housekeeping",
  "maintenance",
];

export const STAFF_ROLE_CONFIG: Record<StaffRole, StaffRoleConfig> = {
  manager: {
    key: "manager",
    route: "/admin",
    ar: "مدير الفندق",
    en: "Hotel Manager",
    subtitleAr: "إشراف شامل على جميع الأقسام والتحليلات والإعدادات",
    subtitleEn: "Full oversight across all departments, analytics & settings",
    badgeBgClass: "bg-[var(--accent-soft)]",
    accentTextClass: "text-[var(--accent-gold)]",
    allowedTabs: ["overview", "requests", "qr_studio", "rooms", "kitchen_stock", "analytics", "cms", "website"],
    canViewAllDepartments: true,
    showFinancialAmounts: true,
    demoPin: import.meta.env?.DEV ? "1234" : "",
  },
  kitchen: {
    key: "kitchen",
    route: "/kitchen",
    ar: "المطبخ والبوفيه",
    en: "Kitchen & Buffet",
    subtitleAr: "إدارة تحضير طلبات الطعام والبوفيه وتوفر الأصناف فقط",
    subtitleEn: "Food preparation queue, buffet control & dish availability only",
    badgeBgClass: "bg-amber-500/15",
    accentTextClass: "text-amber-600 dark:text-amber-400",
    allowedTabs: ["requests", "kitchen_stock"],
    canViewAllDepartments: false,
    showFinancialAmounts: false,
    demoPin: import.meta.env?.DEV ? "2222" : "",
  },
  room_service: {
    key: "room_service",
    route: "/room-service",
    ar: "خدمة الغرف",
    en: "Room Service",
    subtitleAr: "استلام الطلبات الجاهزة من المطبخ وتوصيلها للغرف فقط",
    subtitleEn: "Pickup ready kitchen orders & handle direct room delivery only",
    badgeBgClass: "bg-emerald-500/15",
    accentTextClass: "text-emerald-600 dark:text-emerald-400",
    allowedTabs: ["requests"],
    canViewAllDepartments: false,
    showFinancialAmounts: false,
    demoPin: import.meta.env?.DEV ? "3333" : "",
  },
  reception: {
    key: "reception",
    route: "/reception",
    ar: "الاستقبال",
    en: "Reception",
    subtitleAr: "إدارة طلبات الاستقبال والترقيات وشبكة الغرف",
    subtitleEn: "Manage reception requests, upsell approvals & room grid",
    badgeBgClass: "bg-sky-500/15",
    accentTextClass: "text-sky-600 dark:text-sky-400",
    allowedTabs: ["requests", "rooms", "qr_studio"],
    canViewAllDepartments: false,
    showFinancialAmounts: true,
    demoPin: import.meta.env?.DEV ? "4444" : "",
  },
  housekeeping: {
    key: "housekeeping",
    route: "/housekeeping",
    ar: "التدبير المنزلي",
    en: "Housekeeping",
    subtitleAr: "طلبات التنظيف والوسائد والمناشف وحالة جاهزية الغرف",
    subtitleEn: "Cleaning, towels, amenities & room readiness status only",
    badgeBgClass: "bg-violet-500/15",
    accentTextClass: "text-violet-600 dark:text-violet-400",
    allowedTabs: ["requests", "rooms"],
    canViewAllDepartments: false,
    showFinancialAmounts: false,
    demoPin: import.meta.env?.DEV ? "5555" : "",
  },
  maintenance: {
    key: "maintenance",
    route: "/maintenance",
    ar: "الصيانة",
    en: "Maintenance",
    subtitleAr: "بلاغات الأعطال الفنية والتكييف والكهرباء والسباكة فقط",
    subtitleEn: "Technical tickets for AC, lighting, plumbing & Wi-Fi only",
    badgeBgClass: "bg-orange-500/15",
    accentTextClass: "text-orange-600 dark:text-orange-400",
    allowedTabs: ["requests"],
    canViewAllDepartments: false,
    showFinancialAmounts: false,
    demoPin: import.meta.env?.DEV ? "6666" : "",
  },
};

export function isDineInBuffetRequest(req: GuestRequest): boolean {
  return (req.title?.en ?? "").toLowerCase().includes("buffet table");
}

export function isRequestVisibleToRole(req: GuestRequest, role: StaffRole): boolean {
  if (role === "manager") return true;
  if (role === "kitchen") return req.department === "kitchen";
  if (role === "room_service") {
    if (req.department === "room_service") return true;
    return (
      req.department === "kitchen" &&
      req.kind === "room_service" &&
      !isDineInBuffetRequest(req) &&
      (req.status === "ready_for_delivery" ||
        req.status === "on_the_way" ||
        req.status === "completed")
    );
  }
  if (role === "reception") {
    return req.department === "reception" || req.department === "kitchen";
  }
  if (role === "housekeeping") return req.department === "housekeeping";
  if (role === "maintenance") return req.department === "maintenance";
  return false;
}

export function isActiveRequestForRole(req: GuestRequest, role: StaffRole): boolean {
  if (role === "kitchen") {
    return req.status === "received" || req.status === "in_progress";
  }
  return (
    req.status !== "completed" &&
    req.status !== "approved" &&
    req.status !== "declined"
  );
}
