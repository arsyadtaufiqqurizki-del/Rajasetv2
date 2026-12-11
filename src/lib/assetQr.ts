import { toDataURL, toString } from 'qrcode';
import type { Asset } from '../types/asset';

/** The QR payload is the Asset Number exactly — no prefix, suffix, or URL. */
export function getQrValue(asset: Pick<Asset, 'assetNumber'>): string {
  return asset.assetNumber.trim();
}

export function generateQrDataUrl(value: string, size = 512): Promise<string> {
  return toDataURL(value, { width: size, margin: 1, errorCorrectionLevel: 'M' });
}

export function generateQrSvg(value: string): Promise<string> {
  return toString(value, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
}
