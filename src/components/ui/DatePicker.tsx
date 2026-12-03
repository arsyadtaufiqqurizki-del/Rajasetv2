import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatDateDisplay, parseIsoDate, toIsoDateString } from '../../lib/dates';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const PANEL_WIDTH = 288;
const PANEL_HEIGHT_ESTIMATE = 360;

interface DatePickerProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (iso: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  yearFrom?: number;
  yearTo?: number;
}

interface PanelPosition {
  top: number;
  left: number;
  openUp: boolean;
}

export default function DatePicker({
  id,
  name,
  value,
  onChange,
  onBlur,
  placeholder = 'Pick a date',
  disabled = false,
  invalid = false,
  describedBy,
  yearFrom = 1980,
  yearTo,
}: DatePickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const onBlurRef = useRef(onBlur);
  useEffect(() => {
    onBlurRef.current = onBlur;
  });
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PanelPosition>({ top: 0, left: 0, openUp: false });
  const panelId = useId();
  const currentYear = new Date().getFullYear();
  const maxYear = yearTo ?? currentYear + 10;

  const selected = parseIsoDate(value);

  const [viewYear, setViewYear] = useState(() => selected?.getFullYear() ?? currentYear);
  const [viewMonth, setViewMonth] = useState(() => selected?.getMonth() ?? new Date().getMonth());

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = yearFrom; y <= maxYear; y++) list.push(y);
    return list;
  }, [yearFrom, maxYear]);

  const days = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const count = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = Array.from({ length: firstWeekday }, () => null);
    for (let d = 1; d <= count; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < PANEL_HEIGHT_ESTIMATE && rect.top > PANEL_HEIGHT_ESTIMATE;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - PANEL_WIDTH - 8));
    setPosition({
      top: openUp ? rect.top - 8 : rect.bottom + 8,
      left,
      openUp,
    });
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    onBlurRef.current?.();
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      close();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition, close]);

  const handleToggle = () => {
    if (open) {
      close();
      return;
    }
    const parsed = parseIsoDate(value);
    const base = parsed ?? new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  const stepMonth = (delta: number) => {
    const date = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(date.getFullYear());
    setViewMonth(date.getMonth());
  };

  const pickDay = (day: number) => {
    onChange(toIsoDateString(new Date(viewYear, viewMonth, day)));
    close();
  };

  const clearValue = () => {
    onChange('');
    onBlurRef.current?.();
  };

  const todayIso = toIsoDateString(new Date());
  const hasValue = value.trim() !== '';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        name={name}
        disabled={disabled}
        onClick={handleToggle}
        onKeyDown={e => {
          if ((e.key === 'Backspace' || e.key === 'Delete') && hasValue && !disabled) {
            e.preventDefault();
            clearValue();
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-sm text-on-surface transition-colors',
          'hover:border-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary',
          !hasValue && 'text-on-surface-variant',
          invalid && 'border-error focus:border-error focus:ring-error',
          disabled && 'cursor-not-allowed bg-surface-container text-on-surface-variant hover:border-outline-variant',
        )}
      >
        <CalendarIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-on-surface-variant" />
        <span className="flex-1 text-left">
          {hasValue ? formatDateDisplay(value) : placeholder}
        </span>
        {hasValue && !disabled && (
          <span
            aria-hidden="true"
            onClick={e => {
              e.stopPropagation();
              clearValue();
            }}
            className="flex shrink-0 items-center rounded-full p-0.5 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </span>
        )}
      </button>
      {name ? (
        <input type="hidden" name={name} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} />
      ) : null}
      {hasValue && (
        <p aria-hidden="true" className="font-mono text-[11px] text-on-surface-variant">
          {value}
        </p>
      )}
      {open &&
        !disabled &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label="Choose date"
            style={{
              top: position.top,
              left: position.left,
              width: PANEL_WIDTH,
              transform: position.openUp ? 'translateY(-100%)' : undefined,
            }}
            className="fixed z-[70] rounded-xl border border-outline-variant bg-surface-container-lowest p-3 shadow-xl"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => stepMonth(-1)}
                className="rounded-md p-1.5 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              </button>
              <select
                aria-label="Month"
                value={viewMonth}
                onChange={e => setViewMonth(Number(e.target.value))}
                className="min-w-0 flex-1 cursor-pointer rounded-md border border-outline-variant bg-surface-container-lowest px-1.5 py-1.5 text-sm text-on-surface focus:border-primary focus:outline-none"
              >
                {MONTHS.map((label, i) => (
                  <option key={label} value={i}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Year"
                value={years.includes(viewYear) ? viewYear : ''}
                onChange={e => setViewYear(Number(e.target.value))}
                className="w-[86px] shrink-0 cursor-pointer rounded-md border border-outline-variant bg-surface-container-lowest px-1.5 py-1.5 text-sm text-on-surface focus:border-primary focus:outline-none"
              >
                {!years.includes(viewYear) && <option value="">{viewYear}</option>}
                {years.map(y => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => stepMonth(1)}
                className="rounded-md p-1.5 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
              >
                <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            <div aria-hidden="true" className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-on-surface-variant">
              {WEEKDAYS.map(d => (
                <span key={d} className="py-1">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day, i) =>
                day === null ? (
                  <span key={`blank-${i}`} />
                ) : (
                  <button
                    key={day}
                    type="button"
                    onClick={() => pickDay(day)}
                    aria-label={`${day} ${MONTHS[viewMonth]} ${viewYear}`}
                    aria-pressed={toIsoDateString(new Date(viewYear, viewMonth, day)) === value}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center justify-self-center rounded-full text-sm transition-colors',
                      'hover:bg-surface-container-high',
                      toIsoDateString(new Date(viewYear, viewMonth, day)) === value
                        ? 'bg-primary font-semibold text-on-primary hover:bg-primary/90'
                        : toIsoDateString(new Date(viewYear, viewMonth, day)) === todayIso
                          ? 'font-semibold text-primary ring-1 ring-primary'
                          : 'text-on-surface',
                    )}
                  >
                    {day}
                  </button>
                ),
              )}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-outline-variant/40 pt-2">
              <button
                type="button"
                onClick={() => {
                  const today = new Date();
                  setViewYear(today.getFullYear());
                  setViewMonth(today.getMonth());
                  onChange(toIsoDateString(today));
                  close();
                }}
                className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-surface-container-high"
              >
                Today
              </button>
              {hasValue && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    close();
                  }}
                  className="rounded-md px-2 py-1 text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                >
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
