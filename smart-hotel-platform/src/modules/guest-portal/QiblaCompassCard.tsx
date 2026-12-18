import { useEffect, useMemo, useState } from "react";
import { Compass, LocateFixed, Navigation } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  calculateDistanceToMakkahKm,
  calculateQiblaBearing,
  computeAstronomicalPrayerTimes,
  fetchPrayerTimes,
  getNextPrayer,
  type PrayerSchedule,
} from "../../utils/prayerQibla";

interface QiblaCompassCardProps {
  defaultLat: number;
  defaultLng: number;
}

type SensorState = "idle" | "listening" | "no_sensor" | "denied";

export function QiblaCompassCard({
  defaultLat,
  defaultLng,
}: QiblaCompassCardProps) {
  const { t } = useLanguage();

  const [coords, setCoords] = useState<{ lat: number; lng: number; usingGps: boolean }>({
    lat: defaultLat,
    lng: defaultLng,
    usingGps: false,
  });
  const [schedule, setSchedule] = useState<PrayerSchedule>(() =>
    computeAstronomicalPrayerTimes(defaultLat, defaultLng)
  );
  const [headingDeg, setHeadingDeg] = useState<number>(0);
  const [sensorState, setSensorState] = useState<SensorState>("idle");
  const [gpsStatus, setGpsStatus] = useState<"" | "loading" | "error">("");
  const [, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    fetchPrayerTimes(coords.lat, coords.lng).then((res) => {
      if (active) setSchedule(res);
    });
    return () => {
      active = false;
    };
  }, [coords.lat, coords.lng]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (sensorState !== "listening") return;
    let receivedEvent = false;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const webkitHeading = (
        event as DeviceOrientationEvent & { webkitCompassHeading?: number }
      ).webkitCompassHeading;
      if (typeof webkitHeading === "number" && !Number.isNaN(webkitHeading)) {
        receivedEvent = true;
        setHeadingDeg(webkitHeading);
      } else if (typeof event.alpha === "number" && !Number.isNaN(event.alpha)) {
        receivedEvent = true;
        setHeadingDeg((360 - event.alpha) % 360);
      }
    };

    window.addEventListener("deviceorientationabsolute", handleOrientation as EventListener);
    window.addEventListener("deviceorientation", handleOrientation);

    const fallbackTimer = window.setTimeout(() => {
      if (!receivedEvent) {
        setSensorState("no_sensor");
      }
    }, 1800);

    return () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener(
        "deviceorientationabsolute",
        handleOrientation as EventListener
      );
      window.removeEventListener("deviceorientation", handleOrientation);
    };
  }, [sensorState]);

  const qiblaBearing = useMemo(
    () => calculateQiblaBearing(coords.lat, coords.lng),
    [coords.lat, coords.lng]
  );

  const distanceKm = useMemo(
    () => calculateDistanceToMakkahKm(coords.lat, coords.lng),
    [coords.lat, coords.lng]
  );

  const nextPrayer = getNextPrayer(schedule);
  const relativeAngle = ((qiblaBearing - headingDeg) % 360 + 360) % 360;
  const isAligned =
    sensorState === "listening" && (relativeAngle <= 6 || relativeAngle >= 354);

  useEffect(() => {
    if (isAligned && typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(25);
      } catch {
        // Ignore unsupported vibration API
      }
    }
  }, [isAligned]);

  const handleEnableCompass = async () => {
    const devOrient = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof devOrient?.requestPermission === "function") {
      try {
        const perm = await devOrient.requestPermission();
        if (perm === "granted") {
          setSensorState("listening");
        } else {
          setSensorState("denied");
        }
      } catch {
        setSensorState("denied");
      }
      return;
    }

    if ("DeviceOrientationEvent" in window) {
      setSensorState("listening");
    } else {
      setSensorState("no_sensor");
    }
  };

  const handleUseGps = () => {
    if (!("geolocation" in navigator)) {
      setGpsStatus("error");
      return;
    }
    setGpsStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
          usingGps: true,
        });
        setGpsStatus("");
      },
      () => {
        setGpsStatus("error");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const prayerRows: Array<{ key: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha"; time: string }> = [
    { key: "fajr", time: schedule.fajr },
    { key: "dhuhr", time: schedule.dhuhr },
    { key: "asr", time: schedule.asr },
    { key: "maghrib", time: schedule.maghrib },
    { key: "isha", time: schedule.isha },
  ];

  return (
    <section className="surface-card squircle-card space-y-3.5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[var(--accent-gold)]" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {t("concierge.prayerQibla")}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUseGps}
            className="btn-tactile inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
          >
            <LocateFixed className="h-3 w-3" />
            <span>
              {gpsStatus === "loading"
                ? "..."
                : coords.usingGps
                ? t("prayer.gpsActive")
                : t("prayer.useGps")}
            </span>
          </button>

          <button
            type="button"
            onClick={handleEnableCompass}
            className={`btn-tactile rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              sensorState === "listening"
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "btn-primary"
            }`}
          >
            {sensorState === "listening" ? t("prayer.liveSensor") : t("prayer.enableCompass")}
          </button>
        </div>
      </div>

      {/* Compass + Next Prayer */}
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="flex flex-col items-center gap-1.5">
          <div
            className={`relative flex h-24 w-24 items-center justify-center rounded-full border-2 transition-colors ${
              isAligned
                ? "border-emerald-500 bg-emerald-500/10"
                : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            }`}
          >
            <div
              className="absolute inset-0 transition-transform duration-150"
              style={{ transform: `rotate(${-headingDeg}deg)` }}
            >
              <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-red-500">
                N
              </span>
              <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-[var(--text-muted)]">
                S
              </span>
              <span className="absolute top-1/2 right-1.5 -translate-y-1/2 text-[9px] font-bold text-[var(--text-muted)]">
                E
              </span>
              <span className="absolute top-1/2 left-1.5 -translate-y-1/2 text-[9px] font-bold text-[var(--text-muted)]">
                W
              </span>
            </div>

            <div
              className="flex h-14 w-14 items-center justify-center transition-transform duration-150"
              style={{ transform: `rotate(${relativeAngle}deg)` }}
            >
              <Navigation
                className={`h-7 w-7 ${
                  isAligned ? "text-emerald-500" : "text-[var(--accent-gold)]"
                }`}
              />
            </div>
          </div>
          <span className="text-[11px] font-bold tabular-nums text-[var(--text-primary)]">
            {qiblaBearing}° • {distanceKm.toLocaleString()} km
          </span>
        </div>

        <div className="w-full flex-1 space-y-2">
          <div className="flex items-center justify-between rounded-[12px] bg-[var(--accent-soft)] px-3 py-2 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">
              {t("prayer.nextPrayer")}:{" "}
              <strong className="text-[var(--text-primary)]">
                {t(`prayer.${nextPrayer.key}`)}
              </strong>
            </span>
            <span className="font-mono font-bold tabular-nums text-[var(--accent-gold)]">
              {nextPrayer.countdown}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {prayerRows.map((p) => {
              const isNext = p.key === nextPrayer.key;
              return (
                <div
                  key={p.key}
                  className={`rounded-[12px] px-1.5 py-2 text-center transition ${
                    isNext
                      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                      : "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                  }`}
                >
                  <span className="block text-[10px] font-semibold opacity-80">
                    {t(`prayer.${p.key}`)}
                  </span>
                  <span className="mt-1 block font-mono text-[10px] font-bold tabular-nums">
                    {p.time}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span className="font-mono">
              {coords.lat}, {coords.lng}
            </span>
            <span>
              {schedule.source === "aladhan_api"
                ? t("prayer.sourceLive")
                : t("prayer.sourceAstro")}
            </span>
          </div>
        </div>
      </div>

      {sensorState === "no_sensor" && (
        <p className="rounded-[10px] bg-[var(--bg-muted)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
          {t("prayer.noSensorNote")}
        </p>
      )}
      {sensorState === "denied" && (
        <p className="rounded-[10px] bg-amber-500/12 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
          {t("prayer.sensorDenied")}
        </p>
      )}
      {gpsStatus === "error" && (
        <p className="rounded-[10px] bg-amber-500/12 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
          {t("prayer.gpsError")}
        </p>
      )}
      {isAligned && (
        <p className="rounded-[10px] bg-emerald-500/12 px-3 py-1.5 text-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
          {t("prayer.aligned")}
        </p>
      )}
    </section>
  );
}
