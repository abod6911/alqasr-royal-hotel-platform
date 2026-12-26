import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Lock, LogOut, Mail, ShieldAlert, ShieldCheck } from "lucide-react";
import { ThemeToggleButton } from "./ThemeToggleButton";
import { useLanguage } from "../contexts/LanguageContext";
import { signInStaffWithPassword, signOutStaff } from "../services/supabaseAuthService";
import {
  canRoleAccessPortal,
  getDefaultPortalRouteForRole,
  type PortalTarget,
  type StaffMembership,
} from "../services/supabaseStaffHelpers";

interface StaffAuthGateProps {
  targetPortal: PortalTarget;
  title: string;
  subtitle: string;
  logoText?: string;
  hotelName?: string;
  checking: boolean;
  membership: StaffMembership | null;
  hasAuthUser: boolean;
  onAuthenticated: () => void;
  onSignedOut: () => void;
}

export function StaffAuthGate({
  targetPortal,
  title,
  subtitle,
  logoText,
  hotelName,
  checking,
  membership,
  hasAuthUser,
  onAuthenticated,
  onSignedOut,
}: StaffAuthGateProps) {
  const { lang, setLang, t } = useLanguage();
  const navigate = useNavigate();
  const isAr = lang === "ar";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
        <div className="surface-card squircle-lg flex w-full max-w-sm flex-col items-center gap-3 p-8 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--accent-gold)]" />
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            {t("staffAuth.checkingSession")}
          </p>
        </div>
      </div>
    );
  }

  const handleSignOut = async () => {
    await signOutStaff();
    onSignedOut();
  };

  // Authenticated but either missing active membership or lacks role for this portal
  if (hasAuthUser && (!membership || !canRoleAccessPortal(membership.role, targetPortal))) {
    const fallbackRoute = membership
      ? getDefaultPortalRouteForRole(membership.role)
      : "/";

    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
        <div className="surface-card squircle-lg w-full max-w-md space-y-4 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-red-500/15 text-red-500">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              {t("staffAuth.accessDeniedTitle")}
            </h1>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {membership
                ? t("staffAuth.accessDeniedDesc")
                : t("staffAuth.noMembership")}
            </p>
          </div>
          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            {membership && (
              <button
                type="button"
                onClick={() => navigate(fallbackRoute, { replace: true })}
                className="btn-primary flex-1 rounded-[14px] py-2.5 text-xs font-bold"
              >
                {t("staffAuth.goToMyPortal")}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="btn-tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t("staffAuth.signOut")}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !email.trim() || !password) return;
    setErrorMsg("");
    setSubmitting(true);
    try {
      await signInStaffWithPassword(email, password);
      setPassword("");
      onAuthenticated();
    } catch {
      setErrorMsg(t("staffAuth.invalidCreds"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="surface-card squircle-lg w-full max-w-md p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              {logoText && (
                <span className="font-editorial text-sm font-bold tracking-wider text-[var(--accent-gold)]">
                  {logoText}
                </span>
              )}
              {hotelName && (
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  {hotelName}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggleButton compact />
            <button
              type="button"
              onClick={() => setLang(isAr ? "en" : "ar")}
              className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-bold"
            >
              {isAr ? "EN" : "AR"}
            </button>
          </div>
        </div>

        <h1 className="mt-5 text-xl font-bold text-[var(--text-primary)]">
          {title}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
          {subtitle}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
              <Mail className="h-3.5 w-3.5" />
              <span>{t("staffAuth.email")}</span>
            </label>
            <input
              type="email"
              dir="ltr"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@hotel.com"
              disabled={submitting}
              className="w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-sm outline-none focus:border-[var(--accent-primary)] disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
              <Lock className="h-3.5 w-3.5" />
              <span>{t("staffAuth.password")}</span>
            </label>
            <input
              type="password"
              dir="ltr"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={submitting}
              className="w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-sm outline-none focus:border-[var(--accent-primary)] disabled:opacity-60"
            />
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-[12px] bg-red-500/12 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !email.trim() || !password}
            className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] py-3 text-sm font-bold disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {submitting ? t("staffAuth.signingIn") : t("staffAuth.signIn")}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
