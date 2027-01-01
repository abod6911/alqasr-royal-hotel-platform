import type { LanguageCode, LocalizedText, RequestDepartment } from "../../types/hotel";

export type DeliveryPreferenceKey =
  | "leave_at_door"
  | "in_15_min"
  | "when_convenient";

export interface QuickAmenityDefinition {
  id: string;
  department: RequestDepartment;
  title: LocalizedText;
  countable: boolean;
  maxQty?: number;
}

export const QUICK_AMENITY_DEFINITIONS: QuickAmenityDefinition[] = [
  {
    id: "pillows",
    department: "housekeeping",
    title: {
      ar: "وسائد إضافية",
      en: "Extra Pillows",
      fr: "Oreillers supplémentaires",
      tr: "Ekstra Yastık",
    },
    countable: true,
    maxQty: 5,
  },
  {
    id: "towels",
    department: "housekeeping",
    title: {
      ar: "مناشف نظيفة",
      en: "Fresh Towels",
      fr: "Serviettes propres",
      tr: "Temiz Havlu",
    },
    countable: true,
    maxQty: 5,
  },
  {
    id: "iron",
    department: "housekeeping",
    title: {
      ar: "مكواة وطاولة كي",
      en: "Iron & Board",
      fr: "Fer et planche à repasser",
      tr: "Ütü ve Ütü Masası",
    },
    countable: false,
  },
  {
    id: "water",
    department: "room_service",
    title: {
      ar: "مياه شرب",
      en: "Drinking Water",
      fr: "Eau potable",
      tr: "İçme Suyu",
    },
    countable: true,
    maxQty: 5,
  },
  {
    id: "tray_pickup",
    department: "room_service",
    title: {
      ar: "سحب صينية الطعام",
      en: "Clear Dining Tray",
      fr: "Débarrasser le plateau",
      tr: "Tepsi Topla",
    },
    countable: false,
  },
  {
    id: "ice",
    department: "room_service",
    title: {
      ar: "مكعبات ثلج",
      en: "Ice Bucket",
      fr: "Seau à glace",
      tr: "Buz Kovası",
    },
    countable: true,
    maxQty: 5,
  },
  {
    id: "cutlery",
    department: "room_service",
    title: {
      ar: "أدوات مائدة وكؤوس",
      en: "Cutlery & Glasses",
      fr: "Couverts et verres",
      tr: "Çatal Bıçak & Bardak",
    },
    countable: true,
    maxQty: 5,
  },
  {
    id: "prayer",
    department: "housekeeping",
    title: {
      ar: "سجادة صلاة",
      en: "Prayer Mat",
      fr: "Tapis de prière",
      tr: "Seccade",
    },
    countable: false,
  },
  {
    id: "clean",
    department: "housekeeping",
    title: {
      ar: "تنظيف الغرفة الآن",
      en: "Clean Room Now",
      fr: "Nettoyer la chambre maintenant",
      tr: "Odayı Şimdi Temizle",
    },
    countable: false,
  },
];

export const DELIVERY_PREFERENCE_LABELS: Record<DeliveryPreferenceKey, LocalizedText> = {
  leave_at_door: {
    ar: "اتركها عند الباب",
    en: "Leave at door",
    fr: "Déposer devant la porte",
    tr: "Kapıya bırakın",
  },
  in_15_min: {
    ar: "خلال 15 دقيقة",
    en: "In 15 minutes",
    fr: "Dans 15 minutes",
    tr: "15 dakika içinde",
  },
  when_convenient: {
    ar: "عند التوفر",
    en: "Whenever convenient",
    fr: "Dès que possible",
    tr: "Uygun olduğunda",
  },
};

export function toggleAmenitySelection(
  selected: Record<string, number>,
  id: string
): Record<string, number> {
  if (selected[id] && selected[id] > 0) {
    const next = { ...selected };
    delete next[id];
    return next;
  }
  return { ...selected, [id]: 1 };
}

export function adjustAmenityQuantity(
  selected: Record<string, number>,
  id: string,
  delta: number,
  maxQty = 5
): Record<string, number> {
  const current = selected[id] ?? 0;
  const clamped = Math.max(0, Math.min(maxQty, current + delta));
  const next = { ...selected };
  if (clamped <= 0) {
    delete next[id];
  } else {
    next[id] = clamped;
  }
  return next;
}

export interface DepartmentServicePayload {
  department: RequestDepartment;
  itemIds: string[];
  title: LocalizedText;
  originalText: string;
}

function formatAmenityLabel(
  label: string,
  qty: number
): string {
  return qty > 1 ? `${label} × ${qty}` : label;
}

export function buildDepartmentServicePayloads(
  selected: Record<string, number>,
  lang: LanguageCode,
  options?: { deliveryPref?: DeliveryPreferenceKey | null; note?: string }
): DepartmentServicePayload[] {
  const groups = new Map<
    RequestDepartment,
    Array<{ def: QuickAmenityDefinition; qty: number }>
  >();

  for (const def of QUICK_AMENITY_DEFINITIONS) {
    const qty = selected[def.id] ?? 0;
    if (qty <= 0) continue;
    const list = groups.get(def.department) ?? [];
    list.push({ def, qty });
    groups.set(def.department, list);
  }

  const trimmedNote = options?.note?.trim().slice(0, 140) ?? "";
  const deliveryPref = options?.deliveryPref ?? null;
  const payloads: DepartmentServicePayload[] = [];

  for (const [department, entries] of groups.entries()) {
    const title: LocalizedText = {
      ar: entries.map(({ def, qty }) => formatAmenityLabel(def.title.ar, qty)).join("، "),
      en: entries.map(({ def, qty }) => formatAmenityLabel(def.title.en, qty)).join(", "),
      fr: entries
        .map(({ def, qty }) => formatAmenityLabel(def.title.fr ?? def.title.en, qty))
        .join(", "),
      tr: entries
        .map(({ def, qty }) => formatAmenityLabel(def.title.tr ?? def.title.en, qty))
        .join(", "),
    };

    const parts: string[] = [title[lang] || title.en];
    if (deliveryPref) {
      const prefLabel = DELIVERY_PREFERENCE_LABELS[deliveryPref];
      parts.push(prefLabel[lang] || prefLabel.en);
    }
    if (trimmedNote) {
      parts.push(trimmedNote);
    }

    payloads.push({
      department,
      itemIds: entries.map(({ def }) => def.id),
      title,
      originalText: parts.join(" — "),
    });
  }

  return payloads;
}
