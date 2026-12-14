import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { shouldUseEdgeStore } from "@/lib/db/prisma";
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
  const isEdgeDemo = shouldUseEdgeStore();

  const initialError =
    params.error === "forbidden"
      ? locale === "ar"
        ? "ليس لديك صلاحية الوصول إلى هذه البوابة."
        : "You do not have permission to access that portal."
      : params.error === "session_expired"
        ? locale === "ar"
          ? "انتهت الجلسة، يرجى تسجيل الدخول مجدداً."
          : "Your session expired. Please sign in again."
        : undefined;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-[#FAF8F5] px-6 py-12 text-[#121212]">
      <div className="mb-5 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A5A5A] hover:text-[#121212]"
        >
          <BackIcon className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
          <span>{locale === "ar" ? hotel.nameAr : hotel.nameEn}</span>
        </Link>
        <LocaleSwitcher currentLocale={locale} />
      </div>

      <div className="space-y-6 rounded-3xl border border-[#E8E3DC] bg-[#FFFFFF] p-7 shadow-sm">
        <div className="space-y-1">
          <h1 className="font-editorial text-2xl font-semibold text-[#121212]">
            {t.loginTitle}
          </h1>
          <p className="text-xs text-[#5A5A5A]">{t.loginSubtitle}</p>
        </div>

        <LoginForm
          nextPath={params.next}
          initialError={initialError}
          locale={locale}
          showDemoAccess={isEdgeDemo}
          labels={{
            emailLabel: t.emailLabel,
            passwordLabel: t.passwordLabel,
            signInButton: t.signInButton,
            signingInButton: t.signingInButton,
          }}
        />
      </div>
    </main>
  );
}
