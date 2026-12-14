import Link from "next/link";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getPublicHotelSettings } from "@/lib/public/catalog";
import { LocaleSwitcher } from "@/components/public/locale-switcher";
import { LoginForm } from "@/components/public/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [locale, params, hotel] = await Promise.all([
    getLocaleFromCookies(),
    searchParams,
    getPublicHotelSettings(),
  ]);
  const t = getDictionary(locale);
  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;
  const isAr = locale === "ar";

  const initialError =
    params.error === "forbidden"
      ? isAr
        ? "ليس لديك صلاحية الوصول إلى هذه البوابة."
        : "You do not have permission to access that portal."
      : params.error === "session_expired"
        ? isAr
          ? "انتهت الجلسة، يرجى تسجيل الدخول مجدداً."
          : "Your session expired. Please sign in again."
        : undefined;

  return (
    <main className="relative flex min-h-screen flex-col justify-center bg-[#FAF8F5] px-4 py-10 text-[#121212] sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="btn-brand-outline inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium"
          >
            <BackIcon className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
            <span>{isAr ? hotel.nameAr : hotel.nameEn}</span>
          </Link>
          <LocaleSwitcher currentLocale={locale} />
        </div>

        <div className="animate-fade-up overflow-hidden rounded-3xl border border-[#E8E3DC] bg-[#FFFFFF] shadow-xl shadow-black/5">
          {/* Executive Dark Header Strip */}
          <div className="border-b border-[#E8E3DC] bg-[#121212] px-6 py-5 text-[#FAF8F5]">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C5A059]/40 bg-white/5 text-[var(--brand-accent,#C5A059)]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h1 className="font-editorial text-xl font-semibold">
                  {t.loginTitle}
                </h1>
                <p className="text-[11px] text-[#FAF8F5]/75">
                  {t.loginSubtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-7">
            <LoginForm
              nextPath={params.next}
              initialError={initialError}
              locale={locale}
              labels={{
                emailLabel: t.emailLabel,
                passwordLabel: t.passwordLabel,
                signInButton: t.signInButton,
                signingInButton: t.signingInButton,
              }}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
