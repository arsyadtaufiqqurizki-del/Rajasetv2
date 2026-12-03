import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';
import { formatCurrency } from '../lib/money';
import Pagination from './ui/Pagination';
import { TableEmptyRow } from './ui/EmptyState';
import { en as copy } from '../i18n/en';
import { useIsMobile } from '../hooks/useMediaQuery';
import type { Asset } from '../types/asset';

interface DashboardRecentAssetsPanelProps {
  currentAssets: Asset[];
  bookValues: Map<string, number>;
  filteredCount: number;
  page: number;
  totalPages: number;
  onPrevPage: () => void;
  onNextPage: () => void;
  /** Inventory link carrying the dashboard's current filters, so "View all" lands on the same scoped result. */
  viewAllHref: string;
}

const MOBILE_VISIBLE_COUNT = 5;

function statusBadgeClass(level: Asset['statusLevel']) {
  return cn(
    'inline-flex shrink-0 items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold',
    level === 'success' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
    level === 'warning' ? 'bg-amber-100 text-amber-800 border-amber-200' :
    level === 'error' ? 'bg-red-100 text-red-800 border-red-200' :
    'bg-surface-container-high text-on-surface border-outline-variant/50'
  );
}

function MobileAssetList({
  assets,
  bookValues,
  filteredCount,
}: {
  assets: Asset[];
  bookValues: Map<string, number>;
  filteredCount: number;
}) {
  if (filteredCount === 0) {
    return (
      <div className="px-4 py-10 text-center text-sm text-on-surface-variant">
        {copy.emptyState.noAssetData}
      </div>
    );
  }

  return (
    <ul className="divide-y divide-outline-variant/60">
      {assets.slice(0, MOBILE_VISIBLE_COUNT).map((asset) => {
        const bookValue = bookValues.get(asset.id) ?? 0;
        return (
          <li key={asset.id} className="px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate font-mono text-xs tabular-nums text-on-surface">
                {asset.assetNumber || '—'}
              </span>
              <span className="shrink-0 max-w-[84px] truncate rounded-md bg-surface-container px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant">
                {asset.subsidiary || '—'}
              </span>
              <span className={statusBadgeClass(asset.statusLevel)}>{asset.status}</span>
            </div>

            <p className="mt-1.5 line-clamp-2 break-words text-sm font-semibold leading-snug text-on-surface">
              {asset.assetDescription || '—'}
            </p>

            <div className="mt-2 flex items-end justify-between gap-3 border-t border-outline-variant/50 pt-2">
              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Book Value
                </p>
                <p className="truncate font-mono text-sm font-bold tabular-nums text-on-surface">
                  {asset.assetCost === '' ? '-' : formatCurrency(bookValue)}
                </p>
              </div>
              <div className="min-w-0 shrink-0 text-right">
                <p className="text-[9px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Cost
                </p>
                <p className="truncate font-mono text-xs tabular-nums text-on-surface-variant">
                  {formatCurrency(asset.assetCost)}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function DashboardRecentAssetsPanel({
  currentAssets,
  bookValues,
  filteredCount,
  page,
  totalPages,
  onPrevPage,
  onNextPage,
  viewAllHref,
}: DashboardRecentAssetsPanelProps) {
  const isMobile = useIsMobile();

  return (
    <div className="rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm overflow-hidden flex flex-col">
      <div className="p-4 md:p-5 border-b border-outline-variant flex justify-between items-center bg-surface-container-lowest">
        <h3 className="text-base font-semibold text-on-surface">Recent Asset Additions</h3>
        <Link to={viewAllHref} className="shrink-0 text-sm font-medium text-primary hover:underline">
          View all &rarr;
        </Link>
      </div>

      {isMobile ? (
        <MobileAssetList assets={currentAssets} bookValues={bookValues} filteredCount={filteredCount} />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container text-on-surface-variant text-xs font-medium uppercase tracking-wider">
                  <th className="p-3 pl-5" scope="col">Asset Number</th>
                  <th className="p-3 min-w-[300px]" scope="col">Description</th>
                  <th className="p-3" scope="col">Subsidiary</th>
                  <th className="p-3 text-right" scope="col">Cost</th>
                  <th className="p-3 text-right" scope="col">Book Value</th>
                  <th className="p-3 text-center pr-5" scope="col">Status</th>
                </tr>
              </thead>
              <tbody className="text-sm divide-y divide-outline-variant/50">
                {currentAssets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-surface-container-low transition-colors">
                    <td className="p-3 pl-5 font-mono text-on-surface text-xs">{asset.assetNumber}</td>
                    <td className="p-3 text-on-surface font-semibold min-w-[300px] max-w-[300px]">
                      <span className="block truncate" title={asset.assetDescription}>
                        {asset.assetDescription}
                      </span>
                    </td>
                    <td className="p-3 text-on-surface text-xs">{asset.subsidiary}</td>
                    <td className="p-3 text-on-surface-variant text-right font-mono tabular-nums">{formatCurrency(asset.assetCost)}</td>
                    <td className={cn(
                      "p-3 text-right font-mono tabular-nums",
                      bookValues.get(asset.id) === 0 ? "text-on-surface-variant/80" : "text-on-surface-variant"
                    )}>
                      {asset.assetCost === '' ? '-' : formatCurrency(bookValues.get(asset.id) ?? 0)}
                    </td>
                    <td className="p-3 text-center pr-5">
                      <span className={statusBadgeClass(asset.statusLevel)}>{asset.status}</span>
                    </td>
                  </tr>
                ))}
                {filteredCount === 0 && (
                  <TableEmptyRow colSpan={6} message={copy.emptyState.noAssetData} />
                )}
              </tbody>
            </table>
          </div>
          {filteredCount > 0 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              visibleCount={currentAssets.length}
              totalCount={filteredCount}
              onPrev={onPrevPage}
              onNext={onNextPage}
              itemLabel="assets"
            />
          )}
        </>
      )}
    </div>
  );
}
