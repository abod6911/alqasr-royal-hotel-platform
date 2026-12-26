import type { LanguageCode } from "../types/hotel";

interface DictionaryEntry {
  ar: string;
  en: string;
  fr: string;
  tr: string;
}

const PHRASE_DICTIONARY: DictionaryEntry[] = [
  { ar: "وسائد إضافية", en: "Extra Pillows", fr: "Oreillers supplémentaires", tr: "Ekstra Yastık" },
  { ar: "مناشف نظيفة", en: "Fresh Towels", fr: "Serviettes propres", tr: "Temiz Havlu" },
  { ar: "مكواة وطاولة كي", en: "Iron & Board", fr: "Fer et planche à repasser", tr: "Ütü ve Ütü Masası" },
  { ar: "مياه شرب", en: "Drinking Water", fr: "Eau potable", tr: "İçme Suyu" },
  { ar: "سجادة صلاة", en: "Prayer Mat", fr: "Tapis de prière", tr: "Seccade" },
  { ar: "تنظيف الغرفة الآن", en: "Clean Room Now", fr: "Nettoyer la chambre maintenant", tr: "Odayı Şimdi Temizle" },
  { ar: "عدم الإزعاج", en: "Do Not Disturb", fr: "Ne pas déranger", tr: "Rahatsız Etmeyin" },
  { ar: "التكييف لا يبرد بشكل جيد", en: "Air conditioning is not cooling properly", fr: "La climatisation ne refroidit pas correctement", tr: "Klima düzgün soğutmuyor" },
  { ar: "مشكلة في الإضاءة", en: "Lighting issue in the room", fr: "Problème d'éclairage dans la chambre", tr: "Odada aydınlatma sorunu" },
  { ar: "مشكلة سباكة في الحمام", en: "Bathroom plumbing issue", fr: "Problème de plomberie dans la salle de bain", tr: "Banyoda tesisat sorunu" },
  { ar: "التلفاز أو الواي فاي لا يعمل", en: "TV or Wi-Fi connection issue", fr: "Problème de télévision ou Wi-Fi", tr: "TV veya Wi-Fi bağlantı sorunu" },
  { ar: "بدون ثلج من فضلك", en: "No ice please", fr: "Sans glaçons s'il vous plaît", tr: "Lütfen buzsuz olsun" },
  { ar: "توصيل سريع إلى الغرفة", en: "Express delivery to room", fr: "Livraison rapide en chambre", tr: "Odaya hızlı teslimat" },
  { ar: "مغادرة متأخرة", en: "Late Checkout", fr: "Départ tardif", tr: "Geç Çıkış" },
  { ar: "ترقية الغرفة", en: "Room Upgrade", fr: "Surclassement de chambre", tr: "Oda Yükseltme" },
  { ar: "أحتاج منشفة إضافية", en: "I need an extra towel", fr: "J'ai besoin d'une serviette supplémentaire", tr: "Ekstra havluya ihtiyacım var" },
  { ar: "يرجى إرسال زجاجتين ماء", en: "Please send two bottles of water", fr: "Veuillez envoyer deux bouteilles d'eau", tr: "Lütfen iki şişe su gönderin" },
  { ar: "مكيف الهواء يصدر صوتاً", en: "The air conditioner is making noise", fr: "La climatisation fait du bruit", tr: "Klima ses yapıyor" },
];

const TOKEN_GLOSSARY: Array<[RegExp, string, string]> = [
  [/extra\s+pillows?|oreillers?/gi, "وسائد إضافية", "Extra pillows"],
  [/fresh\s+towels?|towels?|serviettes?|havlu/gi, "مناشف نظيفة", "Fresh towels"],
  [/water|eau\s+potable|su/gi, "مياه شرب", "Drinking water"],
  [/no\s+ice|sans\s+gla[çc]ons|buzsuz/gi, "بدون ثلج", "No ice"],
  [/no\s+sugar|sans\s+sucre|şekersiz/gi, "بدون سكر", "No sugar"],
  [/cold|froid|soğuk/gi, "بارد", "Cold"],
  [/hot|chaud|sıcak/gi, "ساخن", "Hot"],
  [/clean\s+room|nettoyer|temizle/gi, "تنظيف الغرفة", "Clean room"],
  [/ac|air\s+condition|climatisation|klima/gi, "التكييف", "Air conditioning"],
  [/wifi|wi-fi|internet/gi, "الواي فاي", "Wi-Fi"],
  [/plumbing|leak|plomberie|tesisat/gi, "السباكة", "Plumbing"],
  [/light|lighting|éclairage|aydınlatma/gi, "الإضاءة", "Lighting"],
  [/late\s+checkout|départ\s+tardif|geç\s+çıkış/gi, "مغادرة متأخرة", "Late checkout"],
  [/please|s'il\s+vous\s+plaît|lütfen/gi, "من فضلك", "Please"],
  [/urgent|asap|immédiat|acil/gi, "عاجل", "Urgent"],
];

export interface TranslationResult {
  translatedText: string;
  targetLang: "ar" | "en";
  provider: "dictionary" | "external_api" | "passthrough";
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Automatic Language Bridge (Guest <-> Staff)
 * Supports instant local dictionary + glossary translation and an optional external HTTP hook
 * (VITE_TRANSLATION_API_URL) for OpenAI / Google Translate in production.
 */
export function translateSynchronously(
  text: string,
  fromLang: LanguageCode,
  targetLang: "ar" | "en"
): TranslationResult {
  const cleaned = text.trim();
  if (!cleaned) {
    return { translatedText: "", targetLang, provider: "passthrough" };
  }

  if (fromLang === targetLang) {
    return { translatedText: cleaned, targetLang, provider: "passthrough" };
  }

  const normalizedInput = normalize(cleaned);
  const exact = PHRASE_DICTIONARY.find((entry) => {
    const candidates = [entry.ar, entry.en, entry.fr, entry.tr].map(normalize);
    return candidates.includes(normalizedInput);
  });

  if (exact) {
    return {
      translatedText: targetLang === "ar" ? exact.ar : exact.en,
      targetLang,
      provider: "dictionary",
    };
  }

  let output = cleaned;
  let replacedAny = false;
  for (const [pattern, arTerm, enTerm] of TOKEN_GLOSSARY) {
    if (pattern.test(output)) {
      replacedAny = true;
      output = output.replace(pattern, targetLang === "ar" ? arTerm : enTerm);
    }
  }

  if (replacedAny) {
    return {
      translatedText: output,
      targetLang,
      provider: "dictionary",
    };
  }

  const langTag =
    targetLang === "ar"
      ? `[مترجم تلقائياً من ${fromLang.toUpperCase()}] ${cleaned}`
      : `[Auto-translated from ${fromLang.toUpperCase()}] ${cleaned}`;

  return {
    translatedText: langTag,
    targetLang,
    provider: "dictionary",
  };
}

export async function translateWithOptionalApi(
  text: string,
  fromLang: LanguageCode,
  targetLang: "ar" | "en"
): Promise<TranslationResult> {
  const endpoint = (
    import.meta as { env?: Record<string, string | undefined> }
  ).env?.VITE_TRANSLATION_API_URL;
  if (endpoint && text.trim()) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, from: fromLang, to: targetLang }),
      });
      if (response.ok) {
        const data = (await response.json()) as { translatedText?: string };
        if (data.translatedText) {
          return {
            translatedText: data.translatedText,
            targetLang,
            provider: "external_api",
          };
        }
      }
    } catch {
      // Fallback cleanly to deterministic hospitality dictionary
    }
  }

  return translateSynchronously(text, fromLang, targetLang);
}
