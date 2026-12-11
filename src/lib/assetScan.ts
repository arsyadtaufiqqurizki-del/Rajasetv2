import type { Asset } from '../types/asset';

/** Trims whitespace and drops the line breaks some scanners append. */
export function normalizeScannedCode(raw: string): string {
  return raw.replace(/[\r\n]+/g, '').trim();
}

/**
 * Looks an asset up by the exact code first, then case-insensitively. Returns an
 * array because assets.asset_number is not guaranteed unique in the database.
 */
export function findAssetsByCode(assets: Asset[], rawCode: string): Asset[] {
  const code = normalizeScannedCode(rawCode);
  if (!code) return [];

  const exact = assets.filter(asset => asset.assetNumber === code);
  if (exact.length > 0) return exact;

  const upper = code.toUpperCase();
  return assets.filter(asset => asset.assetNumber.trim().toUpperCase() === upper);
}
