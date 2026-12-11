import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Edit2,
  ExternalLink,
  ScanLine,
  X,
} from 'lucide-react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import Modal from './ui/Modal';
import AssetPhoto from './AssetPhoto';
import { useAsset, type Asset } from '../contexts/AssetContext';
import { findAssetsByCode, normalizeScannedCode } from '../lib/assetScan';
import { en as copy } from '../i18n/en';

const TITLE_ID = 'asset-scanner-modal-title';

const SCAN_FORMATS = [
  BarcodeFormat.QR_CODE,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.CODE_93,
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.ITF,
  BarcodeFormat.DATA_MATRIX,
  BarcodeFormat.PDF_417,
  BarcodeFormat.AZTEC,
];

type ScannerStatus = 'idle' | 'starting' | 'scanning' | 'result' | 'not-found' | 'error';

interface AssetScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDetails: (asset: Asset) => void;
  onEditAsset: (asset: Asset) => void;
}

function errorName(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) {
    return String((error as { name: unknown }).name);
  }
  return '';
}

function cameraErrorMessage(error: unknown): string {
  switch (errorName(error)) {
    case 'NotAllowedError':
    case 'SecurityError':
      return copy.scanner.permissionDenied;
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return copy.scanner.noCamera;
    case 'NotReadableError':
    case 'TrackStartError':
      return copy.scanner.cameraInUse;
    case 'NotSupportedError':
      return copy.scanner.unsupported;
    default:
      return copy.scanner.genericError;
  }
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-on-surface-variant">{label}</span>
      <span className="text-sm text-on-surface">{value || '—'}</span>
    </div>
  );
}

export default function AssetScannerModal({
  isOpen,
  onClose,
  onOpenDetails,
  onEditAsset,
}: AssetScannerModalProps) {
  const { assets } = useAsset();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const handledRef = useRef(false);

  const [status, setStatus] = useState<ScannerStatus>('idle');
  const [results, setResults] = useState<Asset[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  const reader = useMemo(
    () => new BrowserMultiFormatReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, SCAN_FORMATS]])),
    [],
  );

  const stopCamera = () => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    const video = videoRef.current;
    const stream = video?.srcObject as MediaStream | null;
    stream?.getTracks().forEach(track => track.stop());
    if (video) video.srcObject = null;
  };

  useEffect(() => {
    if (!isOpen) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the state machine when the modal is reopened
    setStatus('idle');
    setResults([]);
    setMessage(null);
    setManualCode('');
    handledRef.current = false;

    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const handleCode = (raw: string) => {
    const code = normalizeScannedCode(raw);
    if (!code) return;

    const matches = findAssetsByCode(assets, code);
    if (matches.length === 0) {
      setResults([]);
      setMessage(copy.scanner.notFound(code));
      setStatus('not-found');
      return;
    }

    setResults(matches);
    setMessage(null);
    setStatus('result');
    navigator.vibrate?.(80);
  };

  const startCamera = async () => {
    if (!videoRef.current) return;

    // getUserMedia only exists in a secure context; over plain HTTP on a LAN IP the
    // browser removes it entirely, so say why instead of failing generically.
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage(window.isSecureContext ? copy.scanner.unsupported : copy.scanner.insecureContext);
      setStatus('error');
      return;
    }

    stopCamera();
    handledRef.current = false;
    setStatus('starting');
    setMessage(null);
    setResults([]);

    const onDecode = (result: { getText: () => string } | undefined, _error: unknown, controls: IScannerControls) => {
      if (!result || handledRef.current) return;
      handledRef.current = true;
      controls.stop();
      controlsRef.current = null;
      handleCode(result.getText());
    };

    try {
      let controls: IScannerControls;
      try {
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          videoRef.current,
          onDecode,
        );
      } catch (error) {
        if (errorName(error) !== 'OverconstrainedError') throw error;
        controls = await reader.decodeFromConstraints({ video: true }, videoRef.current, onDecode);
      }

      controlsRef.current = controls;
      setStatus(prev => (prev === 'starting' ? 'scanning' : prev));
    } catch (error) {
      setMessage(cameraErrorMessage(error));
      setStatus('error');
    }
  };

  const resetAndScan = () => {
    handledRef.current = false;
    void startCamera();
  };

  const closeScanner = () => {
    stopCamera();
    onClose();
  };

  const handleManualSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    handleCode(manualCode);
  };

  const singleResult = results.length === 1 ? results[0] : null;
  const cameraVisible = status === 'starting' || status === 'scanning';

  return (
    <Modal isOpen={isOpen} onClose={closeScanner} labelledBy={TITLE_ID} className="max-w-lg">
      <div className="flex items-start justify-between border-b border-outline-variant/30 p-5">
        <div className="flex items-center gap-2">
          <ScanLine className="h-5 w-5 text-on-surface-variant" aria-hidden="true" />
          <div>
            <h2 id={TITLE_ID} className="text-lg font-bold text-on-surface">{copy.scanner.title}</h2>
            <p className="text-xs text-on-surface-variant">{copy.scanner.description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={closeScanner}
          aria-label={copy.scanner.close}
          className="rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-container-high"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto p-5">
        <div className="relative overflow-hidden rounded-xl border border-outline-variant bg-black">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className={cameraVisible ? 'block h-64 w-full object-cover' : 'hidden'}
          />
          {cameraVisible && (
            <div className="pointer-events-none absolute inset-6 rounded-lg border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
              <span className="absolute left-0 right-0 top-1/2 h-0.5 animate-pulse bg-emerald-400" />
            </div>
          )}
          {!cameraVisible && (
            <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-xs text-zinc-400">
              <Camera className="h-8 w-8" aria-hidden="true" />
              <span>{copy.scanner.description}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 text-sm text-on-surface-variant" aria-live="polite">
          {status === 'starting' && copy.scanner.starting}
          {status === 'scanning' && copy.scanner.scanning}
          {status === 'error' && (
            <span className="flex items-center gap-2 text-error">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              {message}
            </span>
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {cameraVisible ? (
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setStatus('idle');
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:border-error hover:text-error"
            >
              <CameraOff className="h-4 w-4" aria-hidden="true" />
              {copy.scanner.stop}
            </button>
          ) : (
            <button
              type="button"
              onClick={resetAndScan}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-opacity hover:opacity-90"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              {status === 'idle' ? copy.scanner.start : copy.scanner.scanAgain}
            </button>
          )}
        </div>

        <form onSubmit={handleManualSubmit} className="flex flex-col gap-1.5 border-t border-outline-variant/30 pt-4">
          <label htmlFor="scanner-manual-code" className="text-xs font-medium text-on-surface">
            {copy.scanner.manualLabel}
          </label>
          <div className="flex gap-2">
            <input
              id="scanner-manual-code"
              value={manualCode}
              onChange={(event) => setManualCode(event.target.value)}
              placeholder={copy.scanner.manualPlaceholder}
              className="min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg border border-outline-variant px-3 py-2 text-sm font-medium text-on-surface transition-colors hover:border-primary hover:text-primary"
            >
              {copy.scanner.manualSubmit}
            </button>
          </div>
        </form>

        {status === 'not-found' && (
          <p className="rounded-lg bg-error-container/30 px-3 py-2 text-sm text-on-error-container" role="alert">
            {message ?? copy.scanner.unrecognized(manualCode)}
          </p>
        )}

        {status === 'result' && singleResult && (
          <div className="flex flex-col gap-3 rounded-xl border border-outline-variant p-3">
            <div className="flex gap-3">
              <AssetPhoto path={singleResult.imagePath} alt={singleResult.assetDescription} className="h-24 w-24 shrink-0 rounded-lg" />
              <div className="min-w-0">
                <p className="truncate font-mono text-sm font-semibold tabular-nums text-on-surface">
                  {singleResult.assetNumber || '—'}
                </p>
                <p className="line-clamp-2 text-sm font-semibold text-on-surface">{singleResult.assetDescription || '—'}</p>
                <p className="truncate text-xs text-on-surface-variant">{singleResult.subsidiary || '—'}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Asset Class" value={singleResult.categorySegment1} />
              <Field label="Location" value={singleResult.categorySegment2} />
              <Field label="Status" value={singleResult.status} />
              <Field label="Item Status" value={singleResult.itemStatus} />
              <Field label="Verification" value={singleResult.verification ? 'Yes' : 'No'} />
              <Field label="Date Place in Service" value={singleResult.datePlaceInService} />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDetails(singleResult);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-outline-variant px-3 py-1.5 text-xs font-medium text-on-surface transition-colors hover:border-primary hover:text-primary"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.scanner.openDetails}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditAsset(singleResult);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-outline-variant px-3 py-1.5 text-xs font-medium text-on-surface transition-colors hover:border-primary hover:text-primary"
              >
                <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.scanner.editAsset}
              </button>
            </div>
          </div>
        )}

        {status === 'result' && !singleResult && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-on-surface-variant">{copy.scanner.resultCount(results.length)}</p>
            <ul className="flex flex-col gap-2">
              {results.map(asset => (
                <li key={asset.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDetails(asset);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-outline-variant px-3 py-2 text-left transition-colors hover:border-primary hover:bg-surface-container-low"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-mono text-xs tabular-nums text-on-surface">{asset.assetNumber}</span>
                      <span className="block truncate text-sm text-on-surface">{asset.assetDescription}</span>
                      <span className="block truncate text-xs text-on-surface-variant">
                        {asset.subsidiary || '—'} · {asset.categorySegment2 || '—'}
                      </span>
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
