/**
 * Real Astronomical Prayer Times & Qibla Azimuth Engine
 * - Great-circle Qibla bearing & distance to the Kaaba (21.4225° N, 39.8262° E)
 * - Solar-angle Umm al-Qura prayer times calculator (works offline anywhere)
 * - Live AlAdhan API sync (method 4 = Umm al-Qura, Makkah) with automatic fallback
 */

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

export interface PrayerSchedule {
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  source: "aladhan_api" | "astronomical_local";
  dateLabel: string;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function calculateQiblaBearing(lat: number, lng: number): number {
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const dLambda = toRad(KAABA_LNG - lng);

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const bearing = toDeg(Math.atan2(y, x));
  return Math.round(((bearing + 360) % 360) * 10) / 10;
}

export function calculateDistanceToMakkahKm(lat: number, lng: number): number {
  const R = 6371;
  const dLat = toRad(KAABA_LAT - lat);
  const dLng = toRad(KAABA_LNG - lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat)) * Math.cos(toRad(KAABA_LAT)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function normalizeHours(h: number): number {
  return ((h % 24) + 24) % 24;
}

function formatHourMin(decimalHour: number): string {
  const totalMin = Math.round(normalizeHours(decimalHour) * 60) % 1440;
  const hh = String(Math.floor(totalMin / 60)).padStart(2, "0");
  const mm = String(totalMin % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function computeAstronomicalPrayerTimes(
  lat: number,
  lng: number,
  date = new Date()
): PrayerSchedule {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const JD =
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    B -
    1524.5;

  const D = JD - 2451545.0;
  const g = (357.529 + 0.98560028 * D) % 360;
  const q = (280.459 + 0.98564736 * D) % 360;
  const L = (q + 1.915 * Math.sin(toRad(g)) + 0.02 * Math.sin(toRad(2 * g))) % 360;
  const e = 23.439 - 0.00000036 * D;
  const RA = toDeg(Math.atan2(Math.cos(toRad(e)) * Math.sin(toRad(L)), Math.cos(toRad(L)))) / 15;
  const EqT = q / 15 - ((RA + 24) % 24);
  const decl = toDeg(Math.asin(Math.sin(toRad(e)) * Math.sin(toRad(L))));

  const tzOffsetHours = -date.getTimezoneOffset() / 60;
  const dhuhr = 12 + tzOffsetHours - lng / 15 - EqT;

  const sunAngleTime = (angleDeg: number): number => {
    const cosH =
      (Math.sin(toRad(angleDeg)) - Math.sin(toRad(lat)) * Math.sin(toRad(decl))) /
      (Math.cos(toRad(lat)) * Math.cos(toRad(decl)));
    const clamped = Math.max(-1, Math.min(1, cosH));
    return toDeg(Math.acos(clamped)) / 15;
  };

  const fajr = dhuhr - sunAngleTime(-18.5);
  const maghrib = dhuhr + sunAngleTime(-0.833);
  const isha = maghrib + 1.5; // Umm al-Qura (+90 min)

  // Asr (Shafi'i shadow factor = 1)
  const asrAngle = -toDeg(Math.atan(1 / (1 + Math.tan(toRad(Math.abs(lat - decl))))));
  const asr = dhuhr + sunAngleTime(-asrAngle);

  return {
    fajr: formatHourMin(fajr),
    dhuhr: formatHourMin(dhuhr),
    asr: formatHourMin(asr),
    maghrib: formatHourMin(maghrib),
    isha: formatHourMin(isha),
    source: "astronomical_local",
    dateLabel: date.toISOString().slice(0, 10),
  };
}

export async function fetchPrayerTimes(
  lat: number,
  lng: number
): Promise<PrayerSchedule> {
  const localFallback = computeAstronomicalPrayerTimes(lat, lng);
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lng}&method=4`,
      { signal: controller.signal }
    );
    window.clearTimeout(timer);
    if (!res.ok) return localFallback;
    const data = (await res.json()) as {
      data?: {
        timings?: Record<string, string>;
        date?: { readable?: string };
      };
    };
    const timings = data.data?.timings;
    if (!timings?.Fajr || !timings?.Dhuhr || !timings?.Asr || !timings?.Maghrib || !timings?.Isha) {
      return localFallback;
    }
    const clean = (s: string) => s.split(" ")[0];
    return {
      fajr: clean(timings.Fajr),
      dhuhr: clean(timings.Dhuhr),
      asr: clean(timings.Asr),
      maghrib: clean(timings.Maghrib),
      isha: clean(timings.Isha),
      source: "aladhan_api",
      dateLabel: data.data?.date?.readable ?? localFallback.dateLabel,
    };
  } catch {
    return localFallback;
  }
}

export function getNextPrayer(schedule: PrayerSchedule): {
  key: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
  countdown: string;
} {
  const now = new Date();
  const list: Array<{ key: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha"; time: string }> = [
    { key: "fajr", time: schedule.fajr },
    { key: "dhuhr", time: schedule.dhuhr },
    { key: "asr", time: schedule.asr },
    { key: "maghrib", time: schedule.maghrib },
    { key: "isha", time: schedule.isha },
  ];

  for (const item of list) {
    const [hh, mm] = item.time.split(":").map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) continue;
    const target = new Date(now);
    target.setHours(hh, mm, 0, 0);
    if (target > now) {
      const sec = Math.floor((target.getTime() - now.getTime()) / 1000);
      return {
        key: item.key,
        countdown: `${String(Math.floor(sec / 3600)).padStart(2, "0")}:${String(
          Math.floor((sec % 3600) / 60)
        ).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`,
      };
    }
  }

  // Next is tomorrow's Fajr
  const [rawHh, rawMm] = schedule.fajr.split(":").map(Number);
  const hh = Number.isFinite(rawHh) ? rawHh : 5;
  const mm = Number.isFinite(rawMm) ? rawMm : 0;
  const target = new Date(now);
  target.setDate(target.getDate() + 1);
  target.setHours(hh, mm, 0, 0);
  const sec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  return {
    key: "fajr",
    countdown: `${String(Math.floor(sec / 3600)).padStart(2, "0")}:${String(
      Math.floor((sec % 3600) / 60)
    ).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`,
  };
}
