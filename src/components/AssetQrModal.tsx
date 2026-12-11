import { useEffect, useState } from 'react';
import { Copy, Download, Printer, QrCode, X } from 'lucide-react';
import Modal from './ui/Modal';
import AssetQrCode from './AssetQrCode';
import { useAsset } from '../contexts/AssetContext';
import { generateQrDataUrl, getQrValue } from '../lib/assetQr';
import { en as copy } from '../i18n/en';

const TITLE_ID = 'asset-qr-modal-title';

/**
 * The Clipboard API only exists in a secure context, so a plain-HTTP LAN session
 * falls back to the legacy execCommand path instead of silently doing nothing.
 */
async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export default function AssetQrModal() {
  const { qrAsset, setQrAsset } = useAsset();
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const value = qrAsset ? getQrValue(qrAsset) : '';

  useEffect(() => {
    if (!value) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the previous QR when the asset closes
      setDataUrl(null);
      return;
    }
    let cancelled = false;
    generateQrDataUrl(value, 1024)
      .then(url => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!qrAsset) return null;

  const close = () => setQrAsset(null);

  const handleDownload = () => {
    if (!dataUrl || !value) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${value.replace(/[^a-z0-9-_]+/gi, '-')}-qr.png`;
    link.click();
  };

  const handleCopy = async () => {
    if (!value) return;
    setCopied(await copyToClipboard(value));
  };

  const handlePrint = () => {
    window.open(`/print/labels?ids=${encodeURIComponent(qrAsset.id)}`, '_blank', 'noopener');
  };

  return (
    <Modal isOpen={qrAsset !== null} onClose={close} labelledBy={TITLE_ID} className="max-w-md">
      <div className="flex items-start justify-between border-b border-outline-variant/30 p-6">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-on-surface-variant" aria-hidden="true" />
          <div>
            <h2 id={TITLE_ID} className="text-lg font-bold text-on-surface">
              {copy.qr.title}
            </h2>
            <p className="text-xs text-on-surface-variant">{copy.qr.description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={close}
          className="rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-container-high"
          aria-label="Close QR code"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-4 p-6">
        {value ? (
          <>
            <div className="rounded-xl border border-outline-variant bg-white p-4">
              <AssetQrCode value={value} size={220} className="h-[220px] w-[220px]" />
            </div>
            <div className="text-center">
              <p className="text-xs uppercase tracking-wider text-on-surface-variant">{copy.qr.assetNumberLabel}</p>
              <p className="font-mono text-lg font-semibold tabular-nums text-on-surface">{value}</p>
              <p className="mt-1 max-w-xs truncate text-sm text-on-surface-variant" title={qrAsset.assetDescription}>
                {qrAsset.assetDescription || '—'}
              </p>
              <p className="text-sm text-on-surface-variant">{qrAsset.subsidiary || '—'}</p>
            </div>
            {!qrAsset.imagePath && (
              <p className="text-center text-xs text-on-surface-variant">{copy.qr.noPhotoHint}</p>
            )}
          </>
        ) : (
          <p className="py-10 text-center text-sm text-error" role="alert">{copy.qr.missingNumber}</p>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-outline-variant/30 p-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={handleCopy}
          disabled={!value}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          {copied ? copy.qr.copied : copy.qr.copyNumber}
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={!value || !dataUrl}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {copy.qr.downloadPng}
        </button>
        <button
          type="button"
          onClick={handlePrint}
          disabled={!value}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          {copy.qr.printLabel}
        </button>
      </div>
    </Modal>
  );
}
