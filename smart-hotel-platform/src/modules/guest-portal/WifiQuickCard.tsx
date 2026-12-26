import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Download, QrCode, Wifi } from "lucide-react";
import { QrCodeCanvas } from "../../components/QrCodeCanvas";
import { useLanguage } from "../../contexts/LanguageContext";
import { buildIosWifiProfile } from "../../services/securityService";
import { buildWifiQrPayload, copyToClipboard } from "../../utils/wifi";

interface WifiQuickCardProps {
  ssid: string;
  password: string;
  hotelName: string;
  defaultShowQr?: boolean;
}

export function WifiQuickCard({
  ssid,
  password,
  hotelName,
  defaultShowQr = false,
}: WifiQuickCardProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(defaultShowQr);

  const handleCopy = async () => {
    const ok = await copyToClipboard(password);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadIosProfile = () => {
    const xml = buildIosWifiProfile(ssid, password, hotelName);
    const blob = new Blob([xml], { type: "application/x-apple-aspen-config" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${ssid.replace(/[^a-zA-Z0-9_-]/g, "_")}.mobileconfig`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const wifiQrPayload = buildWifiQrPayload(ssid, password);

  return (
    <section className="surface-card squircle-lg space-y-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--text-primary)]">
            <Wifi className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t("guest.wifiTitle")}
            </h3>
            <p className="truncate font-mono text-xs font-semibold text-[var(--text-muted)]" dir="ltr">
              {ssid}
            </p>
          </div>
        </div>

        {!defaultShowQr && (
          <button
            type="button"
            onClick={() => setShowQr((prev) => !prev)}
            className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>{showQr ? t("guest.hideWifiQr") : t("guest.showWifiQr")}</span>
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {showQr && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="overflow-hidden"
          >
            <div className="flex flex-col items-center gap-2.5 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 py-5">
              <QrCodeCanvas value={wifiQrPayload} size={184} />
              <p className="text-center text-xs font-medium text-[var(--text-muted)]">
                {t("guest.scanToConnect")}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between gap-2 rounded-[16px] bg-[var(--bg-muted)] px-4 py-3">
        <div className="min-w-0">
          <span className="block text-[11px] text-[var(--text-muted)]">
            {t("guest.wifiPassword")}
          </span>
          <span
            dir="ltr"
            className="block font-mono text-base font-bold tracking-wider text-[var(--text-primary)]"
          >
            {password}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="btn-primary inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? t("common.copied") : t("common.copy")}</span>
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <p className="text-[11px] text-[var(--text-muted)]">
          {t("guest.wifiHonestNote")}
        </p>
        <button
          type="button"
          onClick={handleDownloadIosProfile}
          className="btn-tactile inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
        >
          <Download className="h-3 w-3" />
          <span>{t("guest.wifiIosProfile")}</span>
        </button>
      </div>
    </section>
  );
}
