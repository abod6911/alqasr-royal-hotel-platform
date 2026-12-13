import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { LocaleSwitcher } from "@/components/public/locale-switcher";
import { LoginForm } from "@/components/public/login-form";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [locale, params] = await Promise.all([
    getLocaleFromCookies(),
    searchParams,
  ]);
  const t = getDictionary(locale);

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
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-900">
          {t.hotelName}
        </span>
        <LocaleSwitcher currentLocale={locale} />
      </div>

      <Card className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">{t.loginTitle}</h1>
          <p className="text-xs text-slate-500">{t.loginSubtitle}</p>
        </div>

        <LoginForm
          nextPath={params.next}
          initialError={initialError}
          labels={{
            emailLabel: t.emailLabel,
            passwordLabel: t.passwordLabel,
            signInButton: t.signInButton,
            signingInButton: t.signingInButton,
          }}
        />
      </Card>
    </main>
  );
}
