import type { KeyboardEvent } from 'react';
import { cn } from '../lib/utils';
import { formatCurrency } from '../lib/money';
import { formatDateDMY } from '../lib/dates';
import type { Asset } from '../contexts/AssetContext';
import { en as copy } from '../i18n/en';
import AssetRowActions from './AssetRowActions';
import AssetPhoto from './AssetPhoto';

interface AssetCardListProps {
  assets: Asset[];
  selectedAssets: Set<string>;
  bookValues: Map<string, number>;
  onSelectAsset: (assetId: string, checked: boolean) => void;
  onEditAsset: (asset: Asset) => void;
  onDeleteAsset: (assetId: string) => void;
  onViewQr?: (asset: Asset) => void;
  onRowClick?: (asset: Asset) => void;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onAddNew?: () => void;
}

const PILL = 'inline-flex max-w-[84px] items-center truncate rounded-md border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700';

export default function AssetCardList({
  assets,
  selectedAssets,
  bookValues,
  onSelectAsset,
  onEditAsset,
  onDeleteAsset,
  onViewQr,
  onRowClick,
  hasActiveFilters,
  onClearFilters,
  onAddNew,
}: AssetCardListProps) {
  if (assets.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-12 text-center text-sm text-on-surface-variant">
        <span>{hasActiveFilters ? copy.emptyState.noAssetDataFiltered : copy.emptyState.noAssetData}</span>
        {hasActiveFilters
          ? onClearFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="rounded-lg border border-outline-variant bg-surface px-3 py-1.5 text-xs font-medium text-on-surface transition-colors hover:border-primary hover:text-primary"
            >
              Clear filters
            </button>
          )
          : onAddNew && (
            <button
              type="button"
              onClick={onAddNew}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-opacity hover:opacity-90"
            >
              + Add New Asset
            </button>
          )}
      </div>
    );
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>, asset: Asset) => {
    if (!onRowClick) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onRowClick(asset);
    }
  };

  return (
    <ul className="divide-y divide-outline-variant/60">
      {assets.map((asset) => {
        const selected = selectedAssets.has(asset.id);
        const bookValue = bookValues.get(asset.id) ?? 0;
        const label = asset.assetNumber || asset.assetDescription;

        return (
          <li key={asset.id}>
            <div
              role={onRowClick ? 'button' : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={() => onRowClick?.(asset)}
              onKeyDown={(event) => handleKeyDown(event, asset)}
              className={cn(
                'px-3 py-3 transition-colors focus:outline-none focus-visible:bg-surface-container-low',
                selected ? 'bg-primary/[0.04]' : 'bg-surface-container-lowest active:bg-surface-container-low/60',
                onRowClick && 'cursor-pointer'
              )}
            >
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 cursor-pointer rounded border-outline-variant text-primary focus:ring-primary"
                  checked={selected}
                  onChange={(event) => onSelectAsset(asset.id, event.target.checked)}
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                  aria-label={`Select asset ${label}`}
                />
                <AssetPhoto
                  path={asset.imagePath}
                  alt={asset.assetDescription || label}
                  className="h-9 w-9 shrink-0 rounded-md border border-outline-variant/50"
                />
                <span className="min-w-0 flex-1 truncate font-mono text-xs tabular-nums text-on-surface">
                  {asset.assetNumber || '—'}
                </span>
                <span className={PILL} title={asset.subsidiary}>{asset.subsidiary || '—'}</span>
                <span className={PILL} title={asset.assetBook}>{asset.assetBook || '—'}</span>
                <AssetRowActions
                  assetLabel={label}
                  onViewDetails={onRowClick ? () => onRowClick(asset) : undefined}
                  onViewQr={onViewQr ? () => onViewQr(asset) : undefined}
                  onEdit={() => onEditAsset(asset)}
                  onDelete={() => onDeleteAsset(asset.id)}
                />
              </div>

              <p className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-on-surface">
                {asset.assetDescription || '—'}
              </p>

              <div className="mt-2 flex items-end justify-between gap-3 border-t border-outline-variant/50 pt-2">
                <div className="min-w-0">
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    Book Value
                  </p>
                  <p className="truncate font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {asset.assetCost === '' ? '-' : formatCurrency(bookValue)}
                  </p>
                </div>
                <div className="shrink-0 text-right text-[10px] leading-4 text-on-surface-variant">
                  <p>
                    Cost{' '}
                    <span className="font-mono tabular-nums">{formatCurrency(asset.assetCost)}</span>
                  </p>
                  <p>
                    In service{' '}
                    <span className="font-mono tabular-nums">{formatDateDMY(asset.datePlaceInService)}</span>
                  </p>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
