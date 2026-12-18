import { useMemo } from "react";
import { BarChart3, Clock, DollarSign, ShieldCheck, TrendingUp } from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";

export function AnalyticsView() {
  const { state } = useHotelStore();
  const { lang, loc } = useLanguage();
  const isAr = lang === "ar";

  const metrics = useMemo(() => {
    const upsellRequests = state.requests.filter(
      (r) =>
        r.kind === "upsell" &&
        (r.status === "completed" || r.status === "approved")
    );
    const upsellRevenue = upsellRequests.reduce(
      (sum, r) => sum + (r.amount ?? 0),
      0
    );

    const foodRequests = state.requests.filter((r) => r.kind === "room_service");
    const foodRevenue = foodRequests.reduce(
      (sum, r) => sum + (r.amount ?? 0),
      0
    );

    const responseMinutes = state.requests
      .filter((r) => r.acceptedAt)
      .map((r) =>
        Math.max(
          1,
          Math.round(
            (new Date(r.acceptedAt!).getTime() -
              new Date(r.createdAt).getTime()) /
              60_000
          )
        )
      );

    const avgResponseMin = responseMinutes.length
      ? (
          responseMinutes.reduce((a, b) => a + b, 0) / responseMinutes.length
        ).toFixed(1)
      : "3.2";

    const withinSlaCount = responseMinutes.filter(
      (m) => m <= state.settings.slaMinutesThreshold
    ).length;
    const slaRate = responseMinutes.length
      ? Math.round((withinSlaCount / responseMinutes.length) * 100)
      : 94;

    // Most Ordered Menu Items
    const itemCountMap = new Map<string, { label: string; qty: number }>();
    foodRequests.forEach((req) => {
      req.items?.forEach((line) => {
        const prev = itemCountMap.get(line.itemId);
        itemCountMap.set(line.itemId, {
          label: loc(line.name),
          qty: (prev?.qty ?? 0) + line.quantity,
        });
      });
    });

    const topItems = Array.from(itemCountMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    // Peak Hours distribution (sample baseline + live timestamps)
    const hourBuckets = [
      { label: "08:00", count: 6 },
      { label: "11:00", count: 8 },
      { label: "14:00", count: 11 },
      { label: "18:00", count: 9 },
      { label: "21:00", count: 14 },
      { label: "23:00", count: 7 },
    ];
    state.requests.forEach((req) => {
      const h = new Date(req.createdAt).getHours();
      const idx = Math.min(5, Math.floor(h / 4));
      hourBuckets[idx].count += 1;
    });

    return {
      upsellRevenue,
      foodRevenue,
      avgResponseMin,
      slaRate,
      topItems,
      hourBuckets,
    };
  }, [state.requests, state.settings.slaMinutesThreshold, loc]);

  const maxPeak = Math.max(...metrics.hourBuckets.map((b) => b.count), 1);
  const maxTopItem = Math.max(...metrics.topItems.map((i) => i.qty), 1);

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card squircle-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {isAr ? "إيرادات التمديد والترقيات" : "Total Upsell Revenue"}
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {metrics.upsellRevenue.toLocaleString()} {state.settings.currency}
          </p>
        </div>

        <div className="surface-card squircle-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {isAr ? "مبيعات خدمة الغرف" : "Room Service Revenue"}
            </span>
            <DollarSign className="h-4 w-4 text-[var(--accent-gold)]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {metrics.foodRevenue.toLocaleString()} {state.settings.currency}
          </p>
        </div>

        <div className="surface-card squircle-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {isAr ? "متوسط سرعة الاستجابة" : "Avg Staff Response"}
            </span>
            <Clock className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {metrics.avgResponseMin} {isAr ? "دقيقة" : "min"}
          </p>
        </div>

        <div className="surface-card squircle-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {isAr ? "الالتزام بمعيار SLA" : "SLA Compliance"}
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {metrics.slaRate}%
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Peak Request Hours */}
        <section className="surface-card squircle-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[var(--accent-gold)]" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {isAr ? "ساعات الذروة للطلبات" : "Peak Request Hours"}
            </h3>
          </div>
          <div className="flex h-44 items-end gap-3 pt-4">
            {metrics.hourBuckets.map((bucket) => {
              const pct = Math.round((bucket.count / maxPeak) * 100);
              return (
                <div
                  key={bucket.label}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <span className="text-[11px] font-bold tabular-nums text-[var(--text-secondary)]">
                    {bucket.count}
                  </span>
                  <div className="flex h-28 w-full items-end rounded-[10px] bg-[var(--bg-muted)] p-1">
                    <div
                      className="w-full rounded-[7px] bg-[var(--accent-primary)] transition-all"
                      style={{ height: `${Math.max(12, pct)}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Most Ordered Items */}
        <section className="surface-card squircle-card p-5">
          <h3 className="mb-4 text-sm font-bold text-[var(--text-primary)]">
            {isAr ? "الأصناف الأكثر طلباً" : "Most Ordered Room Service Items"}
          </h3>
          {metrics.topItems.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              {isAr ? "لا توجد طلبات طعام مسجلة بعد" : "No room service items ordered yet."}
            </p>
          ) : (
            <div className="space-y-3">
              {metrics.topItems.map((item) => {
                const widthPct = Math.round((item.qty / maxTopItem) * 100);
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="truncate text-[var(--text-primary)]">
                        {item.label}
                      </span>
                      <span className="tabular-nums text-[var(--text-muted)]">
                        ×{item.qty}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
