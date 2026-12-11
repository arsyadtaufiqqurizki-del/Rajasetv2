import { useRef, type ChangeEvent, type DragEvent } from 'react';
import { Camera, ImagePlus, Trash2, Upload } from 'lucide-react';
import { cn } from '../lib/utils';
import { en as copy } from '../i18n/en';
import AssetPhoto from './AssetPhoto';

interface AssetImageFieldProps {
  currentPath?: string | null;
  pendingFile: File | null;
  previewUrl: string | null;
  error?: string | null;
  disabled?: boolean;
  removing?: boolean;
  onSelect: (file: File) => void;
  onRemove: () => void;
}

export default function AssetImageField({
  currentPath,
  pendingFile,
  previewUrl,
  error,
  disabled,
  removing,
  onSelect,
  onRemove,
}: AssetImageFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const hasImage = Boolean(pendingFile || currentPath);

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onSelect(file);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (disabled) return;
    const file = event.dataTransfer.files?.[0];
    if (file) onSelect(file);
  };

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        disabled={disabled}
        onChange={handleFileInput}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        disabled={disabled}
        onChange={handleFileInput}
      />

      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
        className={cn(
          'flex flex-col gap-4 rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest p-4 sm:flex-row sm:items-center',
          disabled && 'opacity-60',
        )}
      >
        <div className="h-28 w-28 shrink-0 overflow-hidden rounded-lg border border-outline-variant bg-surface-container">
          {pendingFile && previewUrl ? (
            <img src={previewUrl} alt={copy.assetImage.pendingPhoto} className="h-full w-full object-cover" />
          ) : (
            <AssetPhoto
              path={currentPath}
              alt={copy.assetImage.label}
              className="h-full w-full"
              fallback={
                <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-on-surface-variant">
                  <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  <span className="px-2 text-center text-[10px] leading-tight">{copy.assetImage.noPhoto}</span>
                </span>
              }
            />
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface px-3 py-1.5 text-xs font-medium text-on-surface transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {hasImage ? copy.assetImage.replace : copy.assetImage.choose}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface px-3 py-1.5 text-xs font-medium text-on-surface transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.assetImage.takePhoto}
            </button>
            {hasImage && (
              <button
                type="button"
                disabled={disabled}
                onClick={onRemove}
                className="inline-flex items-center gap-1.5 rounded-md border border-error/30 bg-error-container/20 px-3 py-1.5 text-xs font-medium text-error transition-colors hover:bg-error-container/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.assetImage.remove}
              </button>
            )}
          </div>

          <p className="text-xs text-on-surface-variant">{copy.assetImage.help}</p>
          {pendingFile && (
            <p className="truncate text-xs font-medium text-on-surface" title={pendingFile.name}>
              {copy.assetImage.pendingPhoto}: {pendingFile.name}
              <span className="font-normal text-on-surface-variant">
                {' '}· {Math.max(1, Math.round(pendingFile.size / 1024))} KB
              </span>
            </p>
          )}
          {error && <p className="text-xs text-error" role="alert">{error}</p>}
          {!error && removing && <p className="text-xs text-warning">{copy.assetImage.removePending}</p>}
        </div>
      </div>
    </div>
  );
}
