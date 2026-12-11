import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Inventory from './Inventory';
import type { Asset } from '../types/asset';

vi.mock('../contexts/AssetContext', () => ({
  useAsset: () => ({
    assets,
    loading: false,
    error: null,
    refetch: vi.fn(),
    deleteAsset: vi.fn(),
    deleteMultipleAssets: vi.fn(),
    deleteAllAssets: vi.fn(),
    bulkUpdateAssets: vi.fn(),
    setEditingAsset: vi.fn(),
    setIsEditModalOpen: vi.fn(),
    setIsAddModalOpen: vi.fn(),
    subsidiaries: ['PT A'],
    categories1: ['Electronics'],
    categories2: ['HQ'],
    itemStatuses: ['Asset'],
    addAsset: vi.fn(() => Promise.resolve()),
  }),
}));

vi.mock('../lib/activityLogger', () => ({ logActivity: vi.fn() }));

let assets: Asset[] = [];

function makeAsset(index: number): Asset {
  return {
    id: `a-${index}`,
    assetBook: 'OPERATIONS CORP',
    subsidiary: 'TIP',
    assetNumber: `AN-${String(index).padStart(3, '0')}`,
    assetDescription: `Asset ${index}`,
    assetCost: '1,000',
    datePlaceInService: '2026-01-15',
    assetUnits: '1',
    categorySegment1: 'Electronics',
    categorySegment2: 'HQ',
    depreciationMethod: 'Straight-Line',
    lifeInMonths: '36',
    listed: 'Audited',
    status: 'Active',
    statusLevel: 'success',
    verification: true,
    verificationDate: '2026-02-01',
    itemStatus: 'Asset',
    createdAt: '2026-01-01T00:00:00.000Z',
    imagePath: '',
  };
}

function installMatchMedia(mobile: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: mobile && query.includes('max-width: 767px'),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

function renderPage() {
  return render(
    <MemoryRouter>
      <Inventory />
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
  assets = Array.from({ length: 30 }, (_, index) => makeAsset(index + 1));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Inventory — mobile layout', () => {
  it('renders the compact header, KPI grid, filter trigger, and card list instead of the table', async () => {
    installMatchMedia(true);
    const user = userEvent.setup();
    renderPage();

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Asset Inventory' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add New Asset/ })).toBeInTheDocument();

    expect(screen.getByText('Total Assets')).toBeInTheDocument();
    expect(screen.getByText('Total Units')).toBeInTheDocument();
    expect(screen.getByText('Total Asset Cost')).toBeInTheDocument();
    expect(screen.getByText('Total Book Value')).toBeInTheDocument();

    expect(screen.getByText('Showing 1–25 of 30 assets')).toBeInTheDocument();
    expect(screen.getByText('Asset 1')).toBeInTheDocument();
    expect(screen.getByText('AN-001')).toBeInTheDocument();
    expect(screen.queryByText('Asset 26')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Filters/ }));

    expect(screen.getByText('All Subsidiaries')).toBeInTheDocument();
    expect(screen.getByText('All Asset Classes')).toBeInTheDocument();
    expect(screen.getByText('All Statuses')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply Filters' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear Filters' })).toBeInTheDocument();
  });
});
