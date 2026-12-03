import { useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { formatCurrencyWhole } from '../lib/money';
import type { DashboardCategoryPoint } from '../hooks/useDashboardMetrics';
import AllCategoriesModal from './AllCategoriesModal';

const LEGEND_LIMIT = 6;

interface DashboardCategoryPieChartProps {
  data: DashboardCategoryPoint[];
  /** Formatted total valuation — same unit as the segments, unlike a raw asset count. */
  totalValueFormatted: string;
}

export default function DashboardCategoryPieChart({ data, totalValueFormatted }: DashboardCategoryPieChartProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const uniqueData = data.filter((item, index) => (
    data.findIndex(candidate => candidate.name.trim().toLowerCase() === item.name.trim().toLowerCase()) === index
  ));
  const visibleLegend = uniqueData.slice(0, LEGEND_LIMIT);
  const remainingCount = Math.max(0, uniqueData.length - LEGEND_LIMIT);

  return (
    <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 md:p-5 shadow-sm flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold text-on-surface">Asset Categories</h3>
        <button
          onClick={() => setIsModalOpen(true)}
          className="text-sm font-medium text-primary hover:underline"
        >
          View All
        </button>
      </div>
      <div className="flex-1 min-h-[200px] relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} innerRadius={60} outerRadius={80} paddingAngle={2} dataKey="assetCost">
              {data.map((entry, index) => (
                <Cell key={index} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => [formatCurrencyWhole(Number(value)), 'Asset Cost']} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none flex-col mt-2">
          <span className="text-2xl font-bold text-primary">{totalValueFormatted}</span>
          <span className="text-xs text-on-surface-variant">Total Value</span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs md:flex md:flex-wrap md:justify-center md:gap-3">
        {visibleLegend.map((item) => (
          <div key={item.name} className="flex min-w-0 items-center gap-1.5 text-left text-xs font-medium text-on-surface-variant">
            <div className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
            <span className="truncate">{item.name}</span>
          </div>
        ))}
        {remainingCount > 0 && (
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="col-span-2 text-left text-xs font-medium text-primary hover:underline md:col-auto md:text-center"
          >
            +{remainingCount} more
          </button>
        )}
      </div>
      <AllCategoriesModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} data={data} />
    </div>
  );
}
