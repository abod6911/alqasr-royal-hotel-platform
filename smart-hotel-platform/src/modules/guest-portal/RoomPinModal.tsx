import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Lock, ShieldAlert, X } from "lucide-react";
import { useFeatureFlags } from "../../contexts/FeatureFlagsContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  checkAuthLockout,
  clearAuthFailures,
  recordAuthFailure,
} from "../../services/securityService";
import type { Room } from "../../types/hotel";

interface RoomPinModalProps {
  room?: Room | null;
  roomNumber?: string;
  mode?: "local" | "supabase";
  notice?: string;
  canClose?: boolean;
  open: boolean;
  onClose: () => void;
  onVerified: () => void;
  onVerifyPinAsync?: (pin: string) => Promise<{ ok: boolean; errorMessage?: string }>;
}

export function RoomPinModal({
  room,
  roomNumber,
  mode = "local",
  notice,
  canClose = true,
  open,
  onClose,
  onVerified,
  onVerifyPinAsync,
}: RoomPinModalProps) {
  const { t } = useLanguage();
  const { isEnabled } = useFeatureFlags();
  const isSupabaseMode = mode === "supabase" || Boolean(onVerifyPinAsync);
  const showDemoHint = !isSupabaseMode && isEnabled("enableDemoBar") && Boolean(room);
  const displayRoomNumber = room?.roomNumber ?? roomNumber ?? "";
  const maxLen = isSupabaseMode ? 8 : 4;
  const minLen = 4;

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setCode("");
      setError("");
      setSubmitting(false);
    }
  }, [open, displayRoomNumber]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const trimmed = code.trim();
    if (trimmed.length < minLen) return;

    if (onVerifyPinAsync) {
      setError("");
      setSubmitting(true);
      try {
        const result = await onVerifyPinAsync(trimmed);
        if (result.ok) {
          setCode("");
          setError("");
          onVerified();
        } else {
          setError(result.errorMessage || t("security.pinWrong"));
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!room) return;
    const lock = checkAuthLockout("room_pin");
    if (lock.locked) {
      setError(
        t("security.lockedOut").replace("{s}", String(lock.remainingSeconds))
      );
      return;
    }

    const matchesPin = trimmed === room.pinCode;
    const matchesPhone = Boolean(
      room.guestPhoneLast4 && trimmed === room.guestPhoneLast4
    );

    if (matchesPin || matchesPhone) {
      clearAuthFailures("room_pin");
      setError("");
      setCode("");
      onVerified();
    } else {
      const fail = recordAuthFailure("room_pin");
      if (fail.locked) {
        setError(
          t("security.lockedOut").replace("{s}", String(fail.remainingSeconds))
        );
      } else {
        setError(t("security.pinWrong"));
      }
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
        >
          <motion.div
            initial={{ y: 60, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="surface-elevated squircle-lg w-full max-w-sm p-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)]">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t("security.pinTitle")}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t("common.room")} #{displayRoomNumber}
                  </p>
                </div>
              </div>
              {canClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {notice && (
              <div className="mt-3 rounded-[12px] border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-200">
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={maxLen}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, ""));
                  if (error) setError("");
                }}
                placeholder={isSupabaseMode ? "••••••" : "••••"}
                autoFocus
                disabled={submitting}
                className="w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-center font-mono text-2xl tracking-[0.45em] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)] disabled:opacity-60"
              />

              {showDemoHint && room && (
                <p className="text-center text-[11px] text-[var(--text-muted)]">
                  PIN: {room.pinCode}
                  {room.guestPhoneLast4 ? ` / ${room.guestPhoneLast4}` : ""}
                </p>
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-[12px] bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <motion.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                disabled={code.length < minLen || submitting}
                className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] py-3 text-sm font-semibold disabled:opacity-40"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t("common.confirm")}</span>
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
