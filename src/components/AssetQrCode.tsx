import { useEffect, useState } from 'react';
import Skeleton from './ui/Skeleton';
import { cn } from '../lib/utils';
import { generateQrDataUrl } from '../lib/assetQr';
import { en as copy } from '../i18n/en';

interface AssetQrCodeProps {
  value: string;
  size?: number;
  className?: string;
  alt?: string;
}

interface QrState {
  value: string;
  dataUrl: string | null;
  error: boolean;
}

export default function AssetQrCode({ value, size = 256, className, alt }: AssetQrCodeProps) {
  const [state, setState] = useState<QrState | null>(null);

  useEffect(() => {
    if (!value) return;
    let cancelled = false;

    generateQrDataUrl(value, size)
      .then(dataUrl => {
        if (!cancelled) setState({ value, dataUrl, error: false });
      })
      .catch(() => {
        if (!cancelled) setState({ value, dataUrl: null, error: true });
      });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!value) return null;

  const isCurrent = state?.value === value;

  if (!isCurrent) {
    return <Skeleton className={cn('aspect-square', className)} />;
  }

  if (state.error || !state.dataUrl) {
    return (
      <div className={cn('flex aspect-square items-center justify-center rounded-md bg-surface-container text-center text-xs text-on-surface-variant', className)}>
        {copy.qr.generateFailed}
      </div>
    );
  }

  return (
    <img
      src={state.dataUrl}
      alt={alt ?? `QR code for ${value}`}
      width={size}
      height={size}
      className={cn('aspect-square', className)}
    />
  );
}
