import { useEffect, useRef, type ReactNode } from 'react';
import { ImageOff, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAssetImageUrl } from '../hooks/useAssetImageUrl';

interface AssetPhotoProps {
  path?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallback?: ReactNode;
}

/**
 * Renders an asset photo from the private bucket through a short-lived signed URL.
 * Falls back to a placeholder when there is no path, while the URL resolves, or
 * when signing fails. A signed URL that expires while the page is open is re-signed
 * once after the browser reports a load error.
 */
export default function AssetPhoto({ path, alt, className, imgClassName, fallback }: AssetPhotoProps) {
  const { url, loading, error, refresh } = useAssetImageUrl(path);
  const retriedRef = useRef(false);

  useEffect(() => {
    retriedRef.current = false;
  }, [path]);

  const placeholder = fallback ?? (
    <span className="flex h-full w-full items-center justify-center text-on-surface-variant">
      <ImageOff className="h-1/3 w-1/3 min-h-4 min-w-4" aria-hidden="true" />
    </span>
  );

  const handleError = () => {
    if (retriedRef.current) return;
    retriedRef.current = true;
    refresh();
  };

  return (
    <div className={cn('relative overflow-hidden bg-surface-container', className)}>
      {!path && placeholder}
      {path && loading && (
        <span className="absolute inset-0 flex items-center justify-center text-on-surface-variant">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        </span>
      )}
      {path && !loading && (error || !url) && placeholder}
      {path && !loading && url && (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          onError={handleError}
          className={cn('h-full w-full object-cover', imgClassName)}
        />
      )}
    </div>
  );
}
