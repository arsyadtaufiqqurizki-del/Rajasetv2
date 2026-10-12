import React, { useState, useRef, useEffect, useId, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';

interface AutocompleteInputProps {
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  options: string[];
  placeholder?: string;
  required?: boolean;
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
}

export default function AutocompleteInput({ name, value, onChange, options, placeholder, required, id, describedBy, invalid, onBlur }: AutocompleteInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const inputId = id ?? name;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsTyping(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  const displayOptions = useMemo(
    () =>
      isTyping
        ? options.filter(opt => opt.toLowerCase().includes(value.toLowerCase()))
        : options,
    [isTyping, options, value],
  );

  const safeActiveIndex =
    activeIndex >= 0 && activeIndex < displayOptions.length ? activeIndex : -1;
  const expanded = isOpen && displayOptions.length > 0;
  const activeOptionId =
    safeActiveIndex >= 0 ? `${listId}-option-${safeActiveIndex}` : undefined;

  useEffect(() => {
    if (!expanded || safeActiveIndex < 0 || !activeOptionId) return;
    const el = document.getElementById(activeOptionId);
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
  }, [expanded, safeActiveIndex, activeOptionId]);

  const closeList = () => {
    setIsOpen(false);
    setIsTyping(false);
    setActiveIndex(-1);
  };

  const handleSelect = (option: string) => {
    const event = {
      target: { name, value: option }
    } as React.ChangeEvent<HTMLInputElement>;
    onChange(event);
    closeList();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(displayOptions.length > 0 ? 0 : -1);
      } else if (displayOptions.length > 0) {
        setActiveIndex(prev =>
          prev < 0 || prev >= displayOptions.length - 1 ? 0 : prev + 1,
        );
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(displayOptions.length > 0 ? displayOptions.length - 1 : -1);
      } else if (displayOptions.length > 0) {
        setActiveIndex(prev =>
          prev <= 0 ? displayOptions.length - 1 : prev - 1,
        );
      }
    } else if (e.key === 'Enter') {
      if (isOpen && safeActiveIndex >= 0 && displayOptions[safeActiveIndex]) {
        e.preventDefault();
        handleSelect(displayOptions[safeActiveIndex]);
      }
    } else if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeList();
      }
    } else if (e.key === 'Home') {
      if (isOpen && displayOptions.length > 0) {
        e.preventDefault();
        setActiveIndex(0);
      }
    } else if (e.key === 'End') {
      if (isOpen && displayOptions.length > 0) {
        e.preventDefault();
        setActiveIndex(displayOptions.length - 1);
      }
    } else if (e.key === 'Tab') {
      if (isOpen) closeList();
    }
  };

  return (
    <div ref={wrapperRef} className="relative w-full">
      <input
        ref={inputRef}
        type="text"
        id={inputId}
        name={name}
        value={value}
        onChange={(e) => {
          onChange(e);
          setIsTyping(true);
          setIsOpen(true);
          setActiveIndex(0);
        }}
        onBlur={(e) => {
          closeList();
          onBlur?.(e);
        }}
        onFocus={() => {
          setIsTyping(false);
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        required={required}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeOptionId}
        className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 pr-10"
        autoComplete="off"
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Toggle ${name} options`}
        aria-expanded={expanded}
        aria-controls={listId}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (isOpen) {
            closeList();
          } else {
            setIsTyping(false);
            setIsOpen(true);
            setActiveIndex(-1);
            inputRef.current?.focus();
          }
        }}
        className="absolute inset-y-0 right-0 flex items-center pr-3 text-on-surface-variant hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary rounded"
      >
        <ChevronDown className="h-4 w-4" />
      </button>

      {expanded && (
        <ul
          id={listId}
          role="listbox"
          aria-label={`${name} suggestions`}
          className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md bg-surface border border-outline-variant py-1 text-base shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm"
        >
          {displayOptions.map((option, index) => {
            const isActive = index === safeActiveIndex;
            return (
              <li
                key={option}
                id={`${listId}-option-${index}`}
                role="option"
                aria-selected={isActive}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelect(option)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`relative cursor-pointer select-none py-2 px-4 transition-colors ${isActive ? 'bg-surface-container-low text-on-surface' : 'text-on-surface hover:bg-surface-container-low'} ${value === option ? 'font-medium' : ''}`}
              >
                <span className="block truncate">{option}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
