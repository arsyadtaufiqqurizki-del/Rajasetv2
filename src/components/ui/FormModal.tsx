import React from 'react';
import { Loader2, X } from 'lucide-react';
import Modal from './Modal';

interface FormModalProps {
  isOpen: boolean;
  /** id of the heading element, wired to aria-labelledby on the dialog */
  titleId: string;
  title: string;
  /** called by the X button, the Cancel button and Esc — the caller decides whether to ignore it while saving */
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  /** the form body; the error banner and the footer are rendered after it, inside the same <form> */
  children: React.ReactNode;
  submitLabel: string;
  cancelLabel?: string;
  /** disables the chrome, blocks Esc, and swaps submitLabel for a spinner + savingLabel */
  isSaving?: boolean;
  /** disables the submit button on top of isSaving, e.g. while a required picker is empty */
  submitDisabled?: boolean;
  savingLabel?: string;
  /** banner shown between the fields and the footer; nothing is rendered when null */
  error?: string | null;
  /** additional classes for the dialog panel */
  className?: string;
  /** one-line purpose statement rendered under the title */
  subtitle?: string;
  /** status element rendered in the header next to the close button, e.g. a required-fields counter */
  headerStatus?: React.ReactNode;
  /** accessible name for the X button; omitted by default so the chrome stays unchanged */
  closeLabel?: string;
  /** disables native browser validation so managed validation owns the errors */
  noValidate?: boolean;
  /** note rendered at the near end of a sticky footer, e.g. "Required fields marked *." */
  footerNote?: string;
  /** pins the footer actions below the scrollable body instead of scrolling with it */
  stickyFooter?: boolean;
}

export default function FormModal({
  isOpen,
  titleId,
  title,
  onClose,
  onSubmit,
  children,
  submitLabel,
  cancelLabel = 'Cancel',
  isSaving = false,
  submitDisabled = false,
  savingLabel = 'Saving...',
  error = null,
  className = 'max-w-2xl max-h-[90vh] flex flex-col',
  subtitle,
  headerStatus,
  closeLabel,
  noValidate,
  footerNote,
  stickyFooter = false,
}: FormModalProps) {
  const errorBanner = error ? (
    <p
      role="alert"
      className="text-sm text-error bg-error-container/20 border border-error/20 rounded-lg px-3 py-2"
    >
      {error}
    </p>
  ) : null;

  const footerButtons = (
    <>
      <button
        type="button"
        onClick={onClose}
        disabled={isSaving}
        className="px-5 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {cancelLabel}
      </button>
      <button
        type="submit"
        disabled={isSaving || submitDisabled}
        className="px-5 py-2.5 text-sm font-medium text-on-primary bg-primary hover:bg-primary/90 transition-colors rounded-lg shadow-sm disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 min-w-[120px]"
      >
        {isSaving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {savingLabel}
          </>
        ) : (
          submitLabel
        )}
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      labelledBy={titleId}
      closeOnEscape={!isSaving}
      className={className}
    >
      <div className="flex items-center justify-between gap-4 p-6 border-b border-outline-variant/30 shrink-0">
        {subtitle ? (
          <div>
            <h2 id={titleId} className="text-xl font-bold text-on-surface">{title}</h2>
            <p className="mt-1 text-sm text-on-surface-variant">{subtitle}</p>
          </div>
        ) : (
          <h2 id={titleId} className="text-xl font-bold text-on-surface">{title}</h2>
        )}
        <div className="flex items-center gap-3 shrink-0">
          {headerStatus}
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label={closeLabel}
            className="p-2 rounded-full hover:bg-surface-container-high transition-colors text-on-surface-variant disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {stickyFooter ? (
        <form onSubmit={onSubmit} noValidate={noValidate} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
            {children}
            {errorBanner}
          </div>
          <div className="shrink-0 border-t border-outline-variant/30 px-6 py-4 flex items-center gap-3">
            {footerNote ? (
              <p className="text-xs text-on-surface-variant mr-auto">{footerNote}</p>
            ) : null}
            <div className="flex items-center justify-end gap-3 ml-auto">{footerButtons}</div>
          </div>
        </form>
      ) : (
        <form onSubmit={onSubmit} noValidate={noValidate} className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
          {children}
          {errorBanner}
          <div className="mt-4 pt-4 border-t border-outline-variant/30 flex justify-end gap-3">
            {footerButtons}
          </div>
        </form>
      )}
    </Modal>
  );
}
