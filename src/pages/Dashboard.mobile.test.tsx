import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from './Dashboard';
import type { Asset } from '../types/asset';

const mockUseAsset = vi.fn();

vi.mock('../contexts/AssetContext', () => ({
  useAsset: () => mockUseAsset(),
}));

function makeAsset(index: number): Asset {
  return {
    id: `a-${index}`,
    assetBook: 'OPERATIONS CORP',
    subsidiary: 'RAJA',
    assetNumber: `AN-${String(index).padStart(3, '0')}`,
    assetDescription: `Asset ${index}`,
    assetCost: '1,000',
    datePlaceInService: '2026-01-15',
    assetUnits: '1',
    categorySegment1: 'FA Land',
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

function renderDashboard(assets: Asset[]) {
  mockUseAsset.mockReturnValue({
    assets,
    subsidiaries: ['RAJA'],
    categories1: ['FA Land'],
    categories2: ['HQ'],
    itemStatuses: ['Asset'],
    lastFetchedAt: null,
    loading: false,
    error: null,
    refetch: vi.fn(),
    setIsAddModalOpen: vi.fn(),
  });
  return render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>
  );
}

beforeEach(() => {
  installMatchMedia(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Dashboard — mobile layout', () => {
  it('renders the compact KPI grid, status strips, and a top-5 card list instead of the table', () => {
    renderDashboard(Array.from({ length: 7 }, (_, index) => makeAsset(index + 1)));

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Overview Dashboard' })).toBeInTheDocument();

    expect(screen.getByText('Asset Type')).toBeInTheDocument();
    expect(screen.getAllByText('Asset Cost').length).toBeGreaterThan(0);
    expect(screen.getByText('Net Book Value')).toBeInTheDocument();
    expect(screen.getByText('Accumulated Depreciation')).toBeInTheDocument();

    expect(screen.getByText('Needs Attention')).toBeInTheDocument();
    expect(screen.getByText('Listed Status')).toBeInTheDocument();

    expect(screen.getByText('AN-001')).toBeInTheDocument();
    expect(screen.getByText('Asset 5')).toBeInTheDocument();
    expect(screen.queryByText('AN-006')).not.toBeInTheDocument();
    expect(screen.queryByText('Asset 7')).not.toBeInTheDocument();

    expect(screen.queryByText(/Showing \d+ of \d+ assets/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View all/ })).toBeInTheDocument();
  });

  it('opens the filter bottom sheet from the search row', async () => {
    const user = userEvent.setup();
    renderDashboard([makeAsset(1)]);

    await user.click(screen.getByRole('button', { name: /Filters/ }));

    expect(screen.getByText('All Subsidiaries')).toBeInTheDocument();
    expect(screen.getByText('All Asset Classes')).toBeInTheDocument();
    expect(screen.getByText('All Statuses')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More filters' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply' })).toBeInTheDocument();
  });
});
