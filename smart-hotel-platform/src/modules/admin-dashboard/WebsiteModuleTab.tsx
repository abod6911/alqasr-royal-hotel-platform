import { Link } from "react-router-dom";
import { CalendarCheck2, ExternalLink, Lock, ShieldCheck } from "lucide-react";
import { useFeatureFlags } from "../../contexts/FeatureFlagsContext";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";

export function WebsiteModuleTab() {
  const { isEnabled } = useFeatureFlags();
  const { state, setRoomStatus } = useHotelStore();
  const { t, lang, loc } = useLanguage();
  const isAr = lang === "ar";

  const unlocked = isEnabled("enablePublicBookingWebsite");

  if (!unlocked) {
    return (
      <section className="surface-card squircle-lg mx-auto max-w-2xl p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <Lock className="h-7 w-7" />
        </div>

        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3.5 py-1 text-xs font-bold text-amber-600 dark:text-amber-400">
          {t("admin.lockedBadge")}
        </span>

        <h3 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
          {isAr
            ? "وحدة الموقع العام ومحرك الحجز المباشر 360°"
            : "Public Hotel Website & 360° Direct Booking Engine"}
        </h3>

        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
          {isAr
            ? "وحدة إضافية يمكن تفعيلها بضغطة زر من لوحة السوبر أدمن."
            : "Add-on module — unlock with one toggle in Super Admin."}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/super-admin"
            className="btn-primary inline-flex items-center gap-2 rounded-[14px] px-5 py-3 text-xs font-semibold"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{isAr ? "فتح لوحة السوبر أدمن" : "Open Super Admin"}</span>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div className="surface-card squircle-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {isAr ? "الحجوزات المباشرة من الموقع" : "Direct Website Bookings"}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {isAr
                ? "مزامنة فورية مع شبكة الغرف — الغرف المشغولة أو تحت الصيانة تُحجب تلقائياً"
                : "Synced live with Room Grid — occupied & maintenance rooms are automatically blocked"}
            </p>
          </div>
        </div>

        <Link
          to="/"
          className="btn-primary inline-flex items-center gap-2 rounded-[12px] px-4 py-2.5 text-xs font-semibold"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>{isAr ? "معاينة الموقع العام" : "Open Public Website"}</span>
        </Link>
      </div>

      <div className="surface-card squircle-card overflow-x-auto p-4">
        <table className="w-full min-w-[680px] text-start text-xs">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
              <th className="py-2.5 text-start font-semibold">Ref</th>
              <th className="py-2.5 text-start font-semibold">{isAr ? "النزيل" : "Guest"}</th>
              <th className="py-2.5 text-start font-semibold">{isAr ? "الفئة والغرفة" : "Category / Room"}</th>
              <th className="py-2.5 text-start font-semibold">{isAr ? "التواريخ" : "Dates"}</th>
              <th className="py-2.5 text-start font-semibold">{isAr ? "الإجمالي" : "Total"}</th>
              <th className="py-2.5 text-start font-semibold">{isAr ? "الحالة" : "Payment"}</th>
              <th className="py-2.5 text-end font-semibold">{isAr ? "إجراء" : "Action"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {state.bookings.map((bk) => {
              const cat = state.categories.find((c) => c.id === bk.categoryId);
              return (
                <tr key={bk.id}>
                  <td className="py-3 font-mono font-bold">{bk.bookingRef}</td>
                  <td className="py-3">
                    <div className="font-semibold">{bk.guestName}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{bk.guestPhone}</div>
                  </td>
                  <td className="py-3">
                    <div>{cat ? loc(cat.name) : bk.categoryId}</div>
                    <div className="text-[11px] font-semibold text-[var(--accent-gold)]">
                      #{bk.assignedRoomNumber}
                    </div>
                  </td>
                  <td className="py-3 font-mono text-[11px]">
                    {bk.checkIn} → {bk.checkOut} ({bk.nights}n)
                  </td>
                  <td className="py-3 font-bold tabular-nums">
                    {bk.totalAmount.toLocaleString()} {state.settings.currency}
                  </td>
                  <td className="py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        bk.paymentStatus === "paid"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                      }`}
                    >
                      {bk.paymentStatus === "paid" ? "PAID" : "PENDING"} ({bk.paymentProvider})
                    </span>
                  </td>
                  <td className="py-3 text-end">
                    <button
                      type="button"
                      onClick={() => setRoomStatus(bk.assignedRoomNumber, "occupied")}
                      className="rounded-[9px] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold hover:opacity-80"
                    >
                      {isAr ? "تأكيد التسكين" : "Confirm Check-In"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
