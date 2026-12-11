import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, MoreVertical, Pencil, QrCode, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils';

interface AssetRowActionsProps {
  assetLabel: string;
  onViewDetails?: () => void;
  onViewQr?: () => void;
  onEdit: () => void;
  onDelete: () => void;
  className?: string;
}

const MENU_WIDTH = 176;
const MENU_HEIGHT = 196;

export default function AssetRowActions({
  assetLabel,
  onViewDetails,
  onViewQr,
  onEdit,
  onDelete,
  className,
}: AssetRowActionsProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  const close = () => setPosition(null);

  useEffect(() => {
    if (!position) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
    }

    function handleViewportChange() {
      close();
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [position]);

  const openMenu = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const top = rect.bottom + MENU_HEIGHT > window.innerHeight
      ? Math.max(8, rect.top - MENU_HEIGHT - 6)
      : rect.bottom + 6;
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));

    setPosition({ top, left });
  };

  const run = (action: () => void) => {
    close();
    action();
  };

  return (
    <div className={cn('inline-flex shrink-0', className)} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          if (position) close();
          else openMenu();
        }}
        aria-haspopup="menu"
        aria-expanded={position !== null}
        aria-label={`Actions for ${assetLabel}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {position && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{ top: position.top, left: position.left, width: MENU_WIDTH }}
          className="fixed z-[60] overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest py-1 shadow-xl ring-1 ring-black/5"
          onClick={(event) => event.stopPropagation()}
        >
          {onViewDetails && (
            <button
              type="button"
              role="menuitem"
              onClick={() => run(onViewDetails)}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <Eye className="h-4 w-4 text-on-surface-variant" />
              View Details
            </button>
          )}
          {onViewQr && (
            <button
              type="button"
              role="menuitem"
              onClick={() => run(onViewQr)}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-on-surface transition-colors hover:bg-surface-container-low"
            >
              <QrCode className="h-4 w-4 text-on-surface-variant" />
              View QR Code
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onEdit)}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-on-surface transition-colors hover:bg-surface-container-low"
          >
            <Pencil className="h-4 w-4 text-on-surface-variant" />
            Edit Asset
          </button>
          <div className="my-1 border-t border-outline-variant" role="separator" />
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onDelete)}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-error transition-colors hover:bg-error-container/40"
          >
            <Trash2 className="h-4 w-4" />
            Delete Asset
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}
