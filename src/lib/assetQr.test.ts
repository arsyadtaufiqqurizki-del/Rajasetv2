import { describe, expect, it } from 'vitest';
import { generateQrDataUrl, generateQrSvg, getQrValue } from './assetQr';

const QR_VALUE = 'AST-2026-001';

describe('getQrValue', () => {
  it('returns the asset number trimmed, with no prefix or URL', () => {
    expect(getQrValue({ assetNumber: '  AST-2026-001  ' })).toBe(QR_VALUE);
  });

  it('returns an empty string when there is no asset number', () => {
    expect(getQrValue({ assetNumber: '   ' })).toBe('');
  });
});

describe('generateQrSvg', () => {
  it('encodes the value as an SVG', async () => {
    const svg = await generateQrSvg(QR_VALUE);

    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });
});

describe('generateQrDataUrl', () => {
  it('resolves a PNG data URL', async () => {
    const dataUrl = await generateQrDataUrl(QR_VALUE, 128);

    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('rejects when the value cannot be encoded', async () => {
    await expect(generateQrDataUrl('', 128)).rejects.toBeTruthy();
  });
});
