import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download } from "lucide-react";

interface QrCodeCanvasProps {
  value: string;
  size?: number;
  downloadName?: string;
  showDownload?: boolean;
  downloadLabel?: string;
}

export function QrCodeCanvas({
  value,
  size = 180,
  downloadName = "qr-code.png",
  showDownload = false,
  downloadLabel = "Download PNG",
}: QrCodeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!canvasRef.current || !value) return;
    setError(false);
    QRCode.toCanvas(
      canvasRef.current,
      value,
      {
        width: size,
        margin: 2,
        color: {
          dark: "#141416",
          light: "#FFFFFF",
        },
      },
      (err) => {
        if (err) setError(true);
      }
    );
  }, [value, size]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = downloadName;
    link.click();
  };

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-xs text-red-500">
        Unable to render QR code
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-2.5">
      <div className="rounded-[18px] bg-white p-2.5 shadow-sm ring-1 ring-black/10">
        <canvas ref={canvasRef} width={size} height={size} className="block" />
      </div>
      {showDownload && (
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{downloadLabel}</span>
        </button>
      )}
    </div>
  );
}
