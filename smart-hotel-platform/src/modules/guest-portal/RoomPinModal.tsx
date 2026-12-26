import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lock, ShieldAlert, X } from "lucide-react";
import { useFeatureFlags } from "../../contexts/FeatureFlagsContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  checkAuthLockout,
  clearAuthFailures,
  recordAuthFailure,
} from "../../services/securityService";
import type { Room } from "../../types/hotel";

interface RoomPinModalProps {
  room: Room;
  open: boolean;
  onClose: () => void;
  onVerified: () => void;
}

export function RoomPinModal({
  room,
  open,
  onClose,
  onVerified,
}: RoomPinModalProps) {
  const { t } = useLanguage();
  const { isEnabled } = useFeatureFlags();
  const showDemoHint = isEnabled("enableDemoBar");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setCode("");
      setError("");
    }
  }, [open, room.roomNumber]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const lock = checkAuthLockout("room_pin");
    if (lock.locked) {
      setError(
        t("security.lockedOut").replace("{s}", String(lock.remainingSeconds))
      );
      return;
    }

    const trimmed = code.trim();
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
                    {t("common.room")} #{room.roomNumber}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="••••"
                autoFocus
                className="w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />

              {showDemoHint && (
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
                disabled={code.length !== 4}
                className="btn-primary w-full rounded-[14px] py-3 text-sm font-semibold disabled:opacity-40"
              >
                {t("common.confirm")}
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
