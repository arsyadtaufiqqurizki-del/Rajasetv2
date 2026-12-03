import { useState } from 'react';
import { Package, TrendingUp, TrendingDown, FileUp, Wallet, Layers } from 'lucide-react';
import { cn } from '../lib/utils';
import { en as copy } from '../i18n/en';
import StatCard from './ui/StatCard';
import ValueWithTooltip from './ui/ValueWithTooltip';

const KPI_VALUE_CLASS = 'text-2xl md:text-3xl font-semibold text-primary';
const KPI_CARD_CLASS = 'p-3.5 md:p-5';
/** Touch layouts have no hover, so the dotted underline only adds visual noise under the figures. */
const KPI_VALUE_UNDERLINE_CLASS = 'no-underline md:underline';

type AssetCountMode = 'rows' | 'units';

interface DashboardKpiRowProps {
  assetsCount: number;
  assetCountChange: number | null;
  totalUnits: number;
  assetUnitsChange: number | null;
  formattedValuation: string;
  fullValuation: string;
  assetCostChange: number | null;
  formattedBookValue: string;
  fullBookValue: string;
  bookValueRatio: number;
  formattedDepreciation: string;
  fullDepreciation: string;
  depreciationRatio: number;
}

function ChangeFooter({ change }: { change: number | null }) {
  if (change === null) {
    return <span className="text-neutral font-medium">{copy.emptyState.noPriorMonthData}</span>;
  }
  if (change === 0) {
    return <span className="text-neutral font-medium">{copy.emptyState.noChangeFromLastMonth}</span>;
  }
  return (
    <>
      <span className={cn('flex items-center font-medium', change > 0 ? 'text-positive' : 'text-negative')}>
        {change > 0 ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
        {Math.abs(change).toFixed(1)}%
      </span>
      <span className="text-on-surface-variant">vs last month</span>
    </>
  );
}

export default function DashboardKpiRow({
  assetsCount,
  assetCountChange,
  totalUnits,
  assetUnitsChange,
  formattedValuation,
  fullValuation,
  assetCostChange,
  formattedBookValue,
  fullBookValue,
  bookValueRatio,
  formattedDepreciation,
  fullDepreciation,
  depreciationRatio,
}: DashboardKpiRowProps) {
  const [countMode, setCountMode] = useState<AssetCountMode>('rows');
  const isUnits = countMode === 'units';

  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 md:gap-6">
      <StatCard
        className={KPI_CARD_CLASS}
        label={
          <span className="flex flex-wrap items-center gap-1 md:flex-nowrap md:gap-2">
            <span>Asset Type</span>
            <select
              value={countMode}
              onChange={(e) => setCountMode(e.target.value as AssetCountMode)}
              aria-label="Asset count mode"
              className="shrink-0 normal-case tracking-normal text-[10px] md:text-[11px] font-semibold md:font-medium leading-none bg-surface-container-low md:bg-surface border border-outline-variant rounded-full md:rounded px-2 md:px-1.5 py-1 md:py-0.5 text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="rows">Rows</option>
              <option value="units">Units</option>
            </select>
          </span>
        }
        icon={<Package className="h-5 w-5 text-primary" />}
        value={(isUnits ? totalUnits : assetsCount).toLocaleString('en-US')}
        valueClassName={KPI_VALUE_CLASS}
        footer={<ChangeFooter change={isUnits ? assetUnitsChange : assetCountChange} />}
      />

      <StatCard
        className={KPI_CARD_CLASS}
        label="Asset Cost"
        icon={<FileUp className="h-5 w-5 text-primary" />}
        value={<ValueWithTooltip value={formattedValuation} full={fullValuation} className={KPI_VALUE_UNDERLINE_CLASS} />}
        valueClassName={KPI_VALUE_CLASS}
        footer={<ChangeFooter change={assetCostChange} />}
      />

      <StatCard
        className={KPI_CARD_CLASS}
        label="Net Book Value"
        icon={<Wallet className="h-5 w-5 text-primary" />}
        value={<ValueWithTooltip value={formattedBookValue} full={fullBookValue} className={KPI_VALUE_UNDERLINE_CLASS} />}
        valueClassName={KPI_VALUE_CLASS}
        footer={<span className="text-on-surface-variant font-medium">{bookValueRatio.toFixed(1)}% of asset cost</span>}
      />

      <StatCard
        className={KPI_CARD_CLASS}
        label="Accumulated Depreciation"
        icon={<Layers className="h-5 w-5 text-primary" />}
        value={<ValueWithTooltip value={formattedDepreciation} full={fullDepreciation} className={KPI_VALUE_UNDERLINE_CLASS} />}
        valueClassName={KPI_VALUE_CLASS}
        footer={<span className="text-on-surface-variant font-medium">{depreciationRatio.toFixed(1)}% depreciated</span>}
      />
    </div>
  );
}
