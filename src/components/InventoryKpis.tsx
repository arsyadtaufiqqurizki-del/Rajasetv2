import { useMediaQuery } from '../hooks/useMediaQuery';
import { formatCompactCurrencyPrecise, formatCurrency } from '../lib/money';

interface InventoryKpisProps {
  assetCount: number;
  unitCount: number;
  totalCost: number;
  totalBookValue: number;
}

interface KpiCardProps {
  label: string;
  value: string;
  fullValue: string;
  useCompact: boolean;
}

function KpiCard({ label, value, fullValue, useCompact }: KpiCardProps) {
  return (
    <div className="min-w-0 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2.5 shadow-sm md:px-5 md:py-4">
      <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant md:text-xs">
        {label}
      </p>
      <p
        className="mt-0.5 truncate font-mono text-base font-bold tabular-nums text-on-surface md:mt-1 md:text-2xl"
        title={useCompact ? fullValue : undefined}
        aria-label={fullValue}
      >
        {value}
      </p>
    </div>
  );
}

export default function InventoryKpis({
  assetCount,
  unitCount,
  totalCost,
  totalBookValue,
}: InventoryKpisProps) {
  const isNarrow = useMediaQuery('(max-width: 399px)');
  const fullCost = formatCurrency(totalCost);
  const fullBookValue = formatCurrency(totalBookValue);

  return (
    <section aria-label="Inventory summary" className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
      <KpiCard
        label="Total Assets"
        value={assetCount.toLocaleString()}
        fullValue={`${assetCount.toLocaleString()} assets`}
        useCompact={false}
      />
      <KpiCard
        label="Total Units"
        value={unitCount.toLocaleString()}
        fullValue={`${unitCount.toLocaleString()} units`}
        useCompact={false}
      />
      <KpiCard
        label="Total Asset Cost"
        value={isNarrow ? formatCompactCurrencyPrecise(totalCost) : fullCost}
        fullValue={fullCost}
        useCompact={isNarrow}
      />
      <KpiCard
        label="Total Book Value"
        value={isNarrow ? formatCompactCurrencyPrecise(totalBookValue) : fullBookValue}
        fullValue={fullBookValue}
        useCompact={isNarrow}
      />
    </section>
  );
}
