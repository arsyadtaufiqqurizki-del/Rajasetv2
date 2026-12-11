import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useAsset } from '../contexts/AssetContext';
import { generateQrDataUrl, getQrValue } from '../lib/assetQr';
import { en as copy } from '../i18n/en';

export default function PrintLabels() {
  const { assets, loading } = useAsset();
  const [searchParams] = useSearchParams();
  const [qrByAsset, setQrByAsset] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);

  const ids = useMemo(
    () => (searchParams.get('ids') ?? '')
      .split(',')
      .map(id => id.trim())
      .filter(Boolean),
    [searchParams],
  );

  const targets = useMemo(
    () => (loading ? [] : ids
      .map(id => assets.find(asset => asset.id === id))
      .filter((asset): asset is NonNullable<typeof asset> => Boolean(asset))),
    [ids, assets, loading],
  );

  useEffect(() => {
    if (loading || targets.length === 0) return;
    let cancelled = false;

    Promise.all(
      targets.map(async asset => {
        const dataUrl = await generateQrDataUrl(getQrValue(asset), 512);
        return [asset.id, dataUrl] as const;
      }),
    ).then(entries => {
      if (cancelled) return;
      setQrByAsset(Object.fromEntries(entries));
      setReady(true);
    }).catch(() => {
      if (!cancelled) setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [loading, targets]);

  useEffect(() => {
    if (!ready || targets.length === 0) return;
    const timer = setTimeout(() => window.print(), 350);
    return () => clearTimeout(timer);
  }, [ready, targets.length]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-on-surface-variant">
        {copy.printLabels.loading}
      </div>
    );
  }

  if (targets.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white p-8 text-center">
        <p className="text-sm text-on-surface-variant">{copy.printLabels.notFound}</p>
        <button
          type="button"
          onClick={() => window.close()}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary"
        >
          {copy.printLabels.done}
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white p-4 text-black">
      <div className="no-print mb-4 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          disabled={!ready}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          {copy.printLabels.print}
        </button>
      </div>

      <div className="print-sheet flex flex-wrap items-center justify-center gap-6">
        {targets.map(asset => (
          <div
            key={asset.id}
            className="print-label flex flex-col justify-between border border-zinc-300 bg-white p-3"
          >
            <div className="flex items-start gap-3">
              {qrByAsset[asset.id] ? (
                <img
                  src={qrByAsset[asset.id]}
                  alt={`QR code for ${getQrValue(asset)}`}
                  className="h-[30mm] w-[30mm] shrink-0"
                />
              ) : (
                <div className="h-[30mm] w-[30mm] shrink-0 animate-pulse rounded bg-zinc-100" />
              )}
              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">
                  {copy.qr.assetNumberLabel}
                </p>
                <p className="truncate font-mono text-sm font-bold leading-tight text-black">
                  {getQrValue(asset) || '—'}
                </p>
              </div>
            </div>

            <p className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-black" title={asset.assetDescription}>
              {asset.assetDescription || '—'}
            </p>

            <div className="mt-1 flex items-end justify-between gap-2 border-t border-zinc-200 pt-1">
              <span className="truncate text-[10px] text-zinc-600">{asset.subsidiary || '—'}</span>
              <span className="shrink-0 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
                {copy.printLabels.brand}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
