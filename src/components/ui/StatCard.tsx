import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface StatCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  icon: React.ReactNode;
  footer?: React.ReactNode;
  tone?: 'default' | 'danger';
  /** overrides the value's default text-primary color, e.g. to conditionally flag a non-zero count */
  valueClassName?: string;
  /** optional mini chart (e.g. sparkline) rendered between value and footer */
  chart?: ReactNode;
  /** extra classes for the card shell, e.g. tighter padding on small screens */
  className?: string;
}

export default function StatCard({ label, value, icon, footer, tone = 'default', valueClassName, chart, className }: StatCardProps) {
  return (
    <div
      className={cn(
        'rounded-xl p-5 flex flex-col shadow-sm border min-w-0',
        tone === 'danger'
          ? 'border-error/20 bg-error-container/5 border-l-4 border-l-error'
          : 'border-outline-variant bg-surface-container-lowest',
        className
      )}
    >
      <div className="flex items-center justify-between text-on-surface-variant font-medium text-xs tracking-wider uppercase mb-3">
        <span className="min-w-0 break-words">{label}</span>
        {icon}
      </div>
      <div className={cn('font-bold mb-2', chart ? 'text-2xl' : 'text-4xl', valueClassName ?? 'text-primary')}>{value}</div>
      {chart}
      {footer && <div className="flex items-center gap-1 text-xs">{footer}</div>}
    </div>
  );
}
