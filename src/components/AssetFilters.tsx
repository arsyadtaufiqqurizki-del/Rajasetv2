import { useState } from 'react';
import { ChevronUp, ChevronDown, Filter, Search, X } from 'lucide-react';
import MultiSelectDropdown from './ui/MultiSelectDropdown';
import BottomSheet from './ui/BottomSheet';
import type { AssetFilterActions, AssetFilterValues, FilterChip } from '../hooks/useAssetFilters';

export interface AssetFilterOptions {
  subsidiaries: string[];
  categories1: string[];
  categories2: string[];
  itemStatuses: string[];
  uniqueStatuses: string[];
}

interface AssetFiltersProps {
  filters: AssetFilterValues;
  actions: AssetFilterActions;
  options: AssetFilterOptions;
  activeFilters: FilterChip[];
  isMobile?: boolean;
}

const SHEET_TITLE_ID = 'asset-filter-sheet-title';

export default function AssetFilters({
  filters, actions, options, activeFilters, isMobile = false,
}: AssetFiltersProps) {
  const {
    subsidiaries, categories1, categories2, itemStatuses, uniqueStatuses,
  } = options;
  const onClearFilters = actions.clearFilters;
  const hiddenActiveCount = [
    filters.location.length > 0,
    filters.listed.length > 0,
    filters.verification.length > 0,
    filters.itemStatus.length > 0,
    Boolean(filters.dateFrom || filters.dateTo),
    Boolean(filters.costMin || filters.costMax),
  ].filter(Boolean).length;

  const [isMoreFiltersOpen, setIsMoreFiltersOpen] = useState(() => hiddenActiveCount > 0);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const activeFilterCount = activeFilters.filter(chip => chip.id !== 'search').length;

  const renderChips = (className: string) => (
    activeFilters.length > 0 && (
      <div className={className}>
        {activeFilters.map(chip => (
          <span
            key={chip.id}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-high py-1 pl-3 pr-1.5 text-xs text-on-surface"
          >
            {chip.label}
            <button
              type="button"
              onClick={chip.onRemove}
              className="rounded-full p-0.5 text-on-surface-variant transition-colors hover:bg-surface-container-highest hover:text-error"
              aria-label={`Remove filter ${chip.label}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
    )
  );

  if (isMobile) {
    return (
      <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-4 w-4 text-on-surface-variant" />
            </div>
            <input
              type="text"
              placeholder="Search by ID or Description..."
              value={filters.searchQuery}
              onChange={(e) => actions.setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-md border border-outline-variant bg-surface pl-9 pr-3 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <button
            type="button"
            onClick={() => setIsSheetOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={isSheetOpen}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-outline-variant bg-surface px-3 text-sm font-medium text-on-surface shadow-sm transition-colors hover:border-primary hover:text-primary"
          >
            <Filter className="h-4 w-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-on-primary">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {renderChips('mt-2 flex gap-1.5 overflow-x-auto pb-0.5')}

        <BottomSheet
          isOpen={isSheetOpen}
          onClose={() => setIsSheetOpen(false)}
          title="Filters"
          labelledBy={SHEET_TITLE_ID}
          footer={
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onClearFilters}
                disabled={activeFilters.length === 0}
                className="h-10 rounded-md border border-outline-variant bg-surface text-sm font-medium text-on-surface transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={() => setIsSheetOpen(false)}
                className="h-10 rounded-md bg-primary text-sm font-medium text-on-primary transition-opacity hover:opacity-90"
              >
                Apply Filters
              </button>
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            <MultiSelectDropdown
              placeholder="All Subsidiaries"
              options={subsidiaries}
              selected={filters.subsidiary}
              onChange={actions.setSubsidiary}
              fullWidth
            />
            <MultiSelectDropdown
              placeholder="All Asset Classes"
              options={categories1}
              selected={filters.category}
              onChange={actions.setCategory}
              fullWidth
            />
            <MultiSelectDropdown
              placeholder="All Statuses"
              options={uniqueStatuses}
              selected={filters.status}
              onChange={actions.setStatus}
              fullWidth
            />

            <button
              type="button"
              onClick={() => setIsMoreFiltersOpen(prev => !prev)}
              aria-expanded={isMoreFiltersOpen}
              aria-controls="asset-more-filters-panel"
              className="flex items-center justify-between rounded-md border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
            >
              <span className="flex items-center gap-1.5">
                More filters
                {hiddenActiveCount > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-on-primary">
                    {hiddenActiveCount}
                  </span>
                )}
              </span>
              {isMoreFiltersOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {isMoreFiltersOpen && (
              <div id="asset-more-filters-panel" className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-3">
                <MultiSelectDropdown
                  placeholder="All Locations"
                  options={categories2}
                  selected={filters.location}
                  onChange={actions.setLocation}
                  searchable
                  fullWidth
                />
                <MultiSelectDropdown
                  placeholder="All Listed"
                  options={['Audited', 'Non-Listed']}
                  selected={filters.listed}
                  onChange={actions.setListed}
                  fullWidth
                />
                <MultiSelectDropdown
                  placeholder="All Verification"
                  options={['Yes', 'No']}
                  selected={filters.verification}
                  onChange={actions.setVerification}
                  fullWidth
                />
                <MultiSelectDropdown
                  placeholder="All Item Statuses"
                  options={itemStatuses}
                  selected={filters.itemStatus}
                  onChange={actions.setItemStatus}
                  fullWidth
                />
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">In service (MM/DD/YYYY)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      lang="en-GB"
                      value={filters.dateFrom}
                      onChange={(e) => actions.setDateFrom(e.target.value)}
                      aria-label="Date place in service from (MM/DD/YYYY)"
                      className="min-w-0 rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <input
                      type="date"
                      lang="en-GB"
                      value={filters.dateTo}
                      onChange={(e) => actions.setDateTo(e.target.value)}
                      aria-label="Date place in service to (MM/DD/YYYY)"
                      className="min-w-0 rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Min cost"
                    value={filters.costMin}
                    onChange={(e) => actions.setCostMin(e.target.value)}
                    className="min-w-0 rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <input
                    type="number"
                    placeholder="Max cost"
                    value={filters.costMax}
                    onChange={(e) => actions.setCostMax(e.target.value)}
                    className="min-w-0 rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>
            )}

            {renderChips('flex flex-wrap gap-2 pt-1')}
          </div>
        </BottomSheet>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          <Filter className="h-4 w-4" />
          Filters
          {activeFilters.length > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold normal-case tracking-normal text-on-primary">
              {activeFilters.length}
            </span>
          )}
        </span>
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-4 w-4 text-on-surface-variant" />
            </div>
            <input
              type="text"
              placeholder="Search by ID or Description..."
              value={filters.searchQuery}
              onChange={(e) => actions.setSearchQuery(e.target.value)}
              className="w-full rounded-md border border-outline-variant bg-surface py-1.5 pl-9 pr-3 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <MultiSelectDropdown
            placeholder="All Subsidiaries"
            options={subsidiaries}
            selected={filters.subsidiary}
            onChange={actions.setSubsidiary}
          />
          <MultiSelectDropdown
            placeholder="All Asset Classes"
            options={categories1}
            selected={filters.category}
            onChange={actions.setCategory}
          />
          <MultiSelectDropdown
            placeholder="All Statuses"
            options={uniqueStatuses}
            selected={filters.status}
            onChange={actions.setStatus}
          />
          <button
            type="button"
            onClick={() => setIsMoreFiltersOpen(prev => !prev)}
            aria-expanded={isMoreFiltersOpen}
            aria-controls="asset-more-filters-panel"
            className="flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface px-3 py-1.5 text-sm text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
          >
            More filters
            {hiddenActiveCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-on-primary">
                {hiddenActiveCount}
              </span>
            )}
            {isMoreFiltersOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
        <button
          onClick={onClearFilters}
          disabled={activeFilters.length === 0}
          className="text-sm font-medium text-secondary transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-secondary"
        >
          Clear Filters
        </button>
      </div>

      {isMoreFiltersOpen && (
        <div id="asset-more-filters-panel" className="flex flex-wrap items-center gap-2.5 rounded-lg border border-outline-variant bg-surface-container-low p-3">
          <MultiSelectDropdown
            placeholder="All Locations"
            options={categories2}
            selected={filters.location}
            onChange={actions.setLocation}
            searchable
          />
          <MultiSelectDropdown
            placeholder="All Listed"
            options={['Audited', 'Non-Listed']}
            selected={filters.listed}
            onChange={actions.setListed}
          />
          <MultiSelectDropdown
            placeholder="All Verification"
            options={['Yes', 'No']}
            selected={filters.verification}
            onChange={actions.setVerification}
          />
          <MultiSelectDropdown
            placeholder="All Item Statuses"
            options={itemStatuses}
            selected={filters.itemStatus}
            onChange={actions.setItemStatus}
          />
          <div className="flex items-center gap-1.5">
            <span className="whitespace-nowrap text-xs text-on-surface-variant" title="This field shows dates using your browser/OS date format, which may not match the DD/MM/YYYY used in the table">
              In service (MM/DD/YYYY):
            </span>
            <input
              type="date"
              lang="en-GB"
              value={filters.dateFrom}
              onChange={(e) => actions.setDateFrom(e.target.value)}
              aria-label="Date place in service from (MM/DD/YYYY)"
              className="rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <span className="text-xs text-on-surface-variant">to</span>
            <input
              type="date"
              lang="en-GB"
              value={filters.dateTo}
              onChange={(e) => actions.setDateTo(e.target.value)}
              aria-label="Date place in service to (MM/DD/YYYY)"
              className="rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              placeholder="Min cost"
              value={filters.costMin}
              onChange={(e) => actions.setCostMin(e.target.value)}
              className="w-28 rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <span className="text-xs text-on-surface-variant">-</span>
            <input
              type="number"
              placeholder="Max cost"
              value={filters.costMax}
              onChange={(e) => actions.setCostMax(e.target.value)}
              className="w-28 rounded-md border border-outline-variant bg-surface px-2.5 py-1.5 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>
      )}

      {renderChips('flex flex-wrap gap-2')}
    </div>
  );
}
