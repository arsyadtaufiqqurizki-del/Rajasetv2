import Skeleton from './ui/Skeleton';

export default function InventorySkeleton() {
  return (
    <div className="flex flex-col gap-3 md:gap-6 flex-1" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading assets…</span>

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-3 shadow-sm md:px-5 md:py-4">
            <Skeleton className="h-2.5 w-16" />
            <Skeleton className="mt-2 h-4 w-24 md:h-6" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-2.5 shadow-sm md:p-4">
        <Skeleton className="h-9 w-full md:h-8" />
      </div>

      <div className="flex flex-col rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm md:flex-1 md:overflow-hidden">
        <div className="border-b border-outline-variant p-3">
          <Skeleton className="h-4 w-full" />
        </div>
        <div className="divide-y divide-outline-variant/30">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="p-4">
              <Skeleton className="h-4 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
