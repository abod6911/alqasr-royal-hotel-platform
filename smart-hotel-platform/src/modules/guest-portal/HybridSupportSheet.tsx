import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Headphones, Loader2, MessageCircle, Phone, Send, X } from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import type { HotelSettings, LocalizedText } from "../../types/hotel";

interface HybridSupportSheetProps {
  roomNumber: string;
  settings: HotelSettings;
  onFeedback?: (msg: string, kind?: "success" | "error") => void;
  onSubmitMessageAsync?: (input: {
    title: LocalizedText;
    originalText: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideFloatingButton?: boolean;
}

export function HybridSupportSheet({
  roomNumber,
  settings,
  onFeedback,
  onSubmitMessageAsync,
  open: controlledOpen,
  onOpenChange,
  hideFloatingButton = false,
}: HybridSupportSheetProps) {
  const { submitRequest } = useHotelStore();
  const { t, lang } = useLanguage();

  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    else setInternalOpen(next);
  };
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || submitting) return;
    setErrorMsg("");

    const title: LocalizedText = {
      ar: `رسالة من الغرفة #${roomNumber}`,
      en: `Guest Message #${roomNumber}`,
      fr: `Message chambre #${roomNumber}`,
      tr: `Oda mesajı #${roomNumber}`,
    };
    const text = message.trim();

    if (onSubmitMessageAsync) {
      setSubmitting(true);
      try {
        const res = await onSubmitMessageAsync({ title, originalText: text });
        if (!res.ok) {
          const msg = res.errorMessage || t("guest.requestFailed");
          setErrorMsg(msg);
          onFeedback?.(msg, "error");
          return;
        }
        setMessage("");
        setSent(true);
        window.setTimeout(() => {
          setSent(false);
          setOpen(false);
        }, 1400);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const outcome = submitRequest({
      roomNumber,
      kind: "concierge_message",
      department: "reception",
      title,
      originalLang: lang,
      originalText: text,
    });

    if (!outcome.ok) {
      const msg =
        outcome.errorCode === "rate_limit_duplicate"
          ? t("security.rateDuplicate").replace(
              "{s}",
              String(outcome.retryAfterSeconds ?? 10)
            )
          : t("security.rateBurst").replace(
              "{s}",
              String(outcome.retryAfterSeconds ?? 15)
            );
      setErrorMsg(msg);
      onFeedback?.(msg, "error");
      return;
    }

    setMessage("");
    setSent(true);
    window.setTimeout(() => {
      setSent(false);
      setOpen(false);
    }, 1400);
  };

  return (
    <>
      {!hideFloatingButton && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => setOpen(true)}
          className="btn-primary fixed bottom-24 end-4 z-40 flex h-13 w-13 items-center justify-center rounded-full shadow-[var(--shadow-float)]"
          aria-label={t("support.title")}
        >
          <Headphones className="h-5 w-5" />
        </motion.button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-sm sm:items-center"
          >
            <motion.div
              initial={{ y: 70, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 70, opacity: 0, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="surface-elevated squircle-lg w-full max-w-md p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t("support.title")}
                </h3>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <a
                  href={`tel:${settings.phone}`}
                  className="btn-tactile flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                >
                  <Phone className="h-4 w-4" />
                  <span>{t("support.call")}</span>
                </a>
                <a
                  href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(
                    `Room #${roomNumber} - Concierge Support`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-tactile flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t("support.whatsapp")}</span>
                </a>
              </div>

              <form
                onSubmit={handleSend}
                className="mt-4 space-y-2.5 border-t border-[var(--border-hairline)] pt-4"
              >
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  {t("support.sendMessage")}
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t("support.placeholder")}
                  className="w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                />
                {errorMsg && (
                  <p className="rounded-[10px] bg-red-500/12 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                    {errorMsg}
                  </p>
                )}
                {sent ? (
                  <div className="rounded-[12px] bg-emerald-500/15 py-2.5 text-center text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {t("support.sent")}
                  </div>
                ) : (
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.96 }}
                    disabled={!message.trim() || submitting}
                    className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] py-3 text-sm font-semibold disabled:opacity-40"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>{t("support.sendMessage")}</span>
                  </motion.button>
                )}
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
