import { useCallback, useEffect, useState } from 'react';
import { getSignedAssetImageUrl, invalidateAssetImageCache } from '../lib/assetImage';
import { en as copy } from '../i18n/en';

interface AssetImageUrlState {
  path: string;
  url: string | null;
  error: string | null;
}

/**
 * Resolves a private object path to a signed URL. The state is keyed by path so
 * a re-render for a different asset does not flash the previous photo; a path
 * that has not resolved yet reports `loading` instead.
 */
export function useAssetImageUrl(path: string | null | undefined): {
  url: string | null;
  loading: boolean;
  error: string | null;
  /** Drops the cached URL and signs it again — used when an `<img>` 403s after expiry. */
  refresh: () => void;
} {
  const [resolved, setResolved] = useState<AssetImageUrlState | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;

    getSignedAssetImageUrl(path).then(url => {
      if (cancelled) return;
      setResolved({ path, url, error: url ? null : copy.assetImage.loadFailed });
    });

    return () => {
      cancelled = true;
    };
  }, [path, reloadToken]);

  const refresh = useCallback(() => {
    if (!path) return;
    invalidateAssetImageCache(path);
    setResolved(null);
    setReloadToken(token => token + 1);
  }, [path]);

  if (!path) return { url: null, loading: false, error: null, refresh };

  const isCurrent = resolved?.path === path;
  return {
    url: isCurrent ? resolved.url : null,
    loading: !isCurrent,
    error: isCurrent ? resolved.error : null,
    refresh,
  };
}
