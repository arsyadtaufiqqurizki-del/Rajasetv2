import { describe, expect, it, vi, beforeEach } from 'vitest';
import { findAssetsByCode, normalizeScannedCode } from './assetScan';
import type { Asset } from '../types/asset';

function makeAsset(overrides: Partial<Asset> = {}): Asset {
  return {
    id: 'a-1',
    assetBook: 'Corporate',
    subsidiary: 'PT Raja Prima',
    assetNumber: 'AST-2026-001',
    assetDescription: 'Laptop',
    assetCost: '1000',
    datePlaceInService: '2026-01-01',
    assetUnits: '1',
    categorySegment1: 'Electronics',
    categorySegment2: 'HQ',
    depreciationMethod: 'Straight Line',
    lifeInMonths: '36',
    listed: 'Audited',
    status: 'Active',
    statusLevel: 'success',
    verification: true,
    verificationDate: '2026-01-01',
    itemStatus: 'Asset',
    createdAt: '2026-01-01T00:00:00.000Z',
    imagePath: '',
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('normalizeScannedCode', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeScannedCode('  AST-001  ')).toBe('AST-001');
  });

  it('drops the line breaks scanners append', () => {
    expect(normalizeScannedCode('AST-001\r\n')).toBe('AST-001');
    expect(normalizeScannedCode('AST-\n001')).toBe('AST-001');
  });

  it('returns an empty string for blank input', () => {
    expect(normalizeScannedCode('   \n ')).toBe('');
  });
});

describe('findAssetsByCode', () => {
  const assets = [
    makeAsset({ id: 'a-1', assetNumber: 'AST-001' }),
    makeAsset({ id: 'a-2', assetNumber: 'AST-002' }),
    makeAsset({ id: 'a-3', assetNumber: 'ast-003' }),
  ];

  it('matches the exact asset number', () => {
    expect(findAssetsByCode(assets, 'AST-002').map(a => a.id)).toEqual(['a-2']);
  });

  it('falls back to a case-insensitive match', () => {
    expect(findAssetsByCode(assets, 'ast-003').map(a => a.id)).toEqual(['a-3']);
  });

  it('ignores surrounding whitespace and line breaks', () => {
    expect(findAssetsByCode(assets, '  AST-001\r\n').map(a => a.id)).toEqual(['a-1']);
  });

  it('returns every row sharing the code, since numbers are not unique in the DB', () => {
    const duplicates = [
      makeAsset({ id: 'd-1', assetNumber: 'DUP-1' }),
      makeAsset({ id: 'd-2', assetNumber: 'DUP-1' }),
    ];

    expect(findAssetsByCode(duplicates, 'DUP-1').map(a => a.id)).toEqual(['d-1', 'd-2']);
  });

  it('returns no matches for an unknown or blank code', () => {
    expect(findAssetsByCode(assets, 'NOPE')).toEqual([]);
    expect(findAssetsByCode(assets, '   ')).toEqual([]);
  });

  it('does not match a partial code', () => {
    expect(findAssetsByCode(assets, 'AST')).toEqual([]);
  });
});
