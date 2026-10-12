import React, { useCallback, useState } from 'react';

/**
 * Form state for an entity modal: the field values plus the transient save state
 * (spinner + error banner) that every Add/Edit pair in this app carries.
 *
 * Lifted out of AddAssetModal and EditAssetModal in Step 6 of "refactoring v2.md",
 * where the pair held six copies of the same three pieces of state and two copies
 * of the same try/catch around the context call.
 *
 * The values are typed as strings throughout: an entity form is a bag of text
 * inputs, and the conversions to the shape the database wants (a boolean here, a
 * comma-stripped number there) happen once, on save, at the call site.
 */
/** Every control an entity form drives its values through. */
export type FormFieldElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export interface EntityForm<T extends Record<string, string>> {
  values: T;
  setValues: React.Dispatch<React.SetStateAction<T>>;
  /** Writes one field, keyed by the input's `name`. */
  handleChange: (e: React.ChangeEvent<FormFieldElement>) => void;
  /** Marks one field touched and validates it, keyed by the input's `name`. */
  handleBlur: (e: React.FocusEvent<FormFieldElement>) => void;
  /** Fields the user has visited; inline errors only render for these or after a submit. */
  touched: Partial<Record<string, boolean>>;
  /** Current client-side validation errors by field name; empty when unused or valid. */
  fieldErrors: Partial<Record<string, string>>;
  isSaving: boolean;
  saveError: string | null;
  /**
   * Wraps the caller's save routine: swallows the default submit, clears the
   * banner, raises `isSaving`, and turns a rejection into `${errorPrefix}: ...`.
   * The caller closes its own modal inside `save` — the hook owns no modal state.
   */
  handleSubmit: (save: (values: T) => Promise<void>) => (e: React.FormEvent) => Promise<void>;
}

export interface EntityFormOptions<T extends Record<string, string>> {
  /** Values the form starts from when `seed` has nothing to offer. */
  initialValues: T;
  /**
   * Whenever this value changes, `isSaving` and `saveError` are cleared and the
   * fields are re-seeded. Add passes its open flag; Edit passes the row being edited.
   */
  resetKey: unknown;
  /**
   * Values for a re-seed. Returning `null` leaves the fields as the user left them —
   * which is what AddAssetModal does when it is closed and reopened. Also called
   * once on mount, so a row that is already selected hydrates in the first render
   * rather than a frame later.
   */
  seed?: () => T | null;
  /** Prefix of the error banner, e.g. `'Failed to save asset'`. */
  errorPrefix: string;
  /**
   * Optional client-side validation, run per field on blur/change and across the
   * whole form on submit. When omitted the hook behaves exactly as before.
   */
  validate?: (values: T) => Partial<Record<string, string>>;
}

export function useEntityForm<T extends Record<string, string>>({
  initialValues,
  resetKey,
  seed,
  errorPrefix,
  validate,
}: EntityFormOptions<T>): EntityForm<T> {
  const [values, setValues] = useState<T>(() => seed?.() ?? initialValues);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [touched, setTouched] = useState<Partial<Record<string, boolean>>>({});
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});

  // Re-seeding during render rather than from an effect: React re-runs the
  // component before committing, so the fields never paint one frame of stale
  // values — and the hook stays clear of `react-hooks/set-state-in-effect`.
  const [lastResetKey, setLastResetKey] = useState(resetKey);
  if (lastResetKey !== resetKey) {
    setLastResetKey(resetKey);
    setIsSaving(false);
    setSaveError(null);
    setTouched({});
    setFieldErrors({});
    const seeded = seed?.();
    if (seeded != null) setValues(seeded);
  }

  const syncFieldError = useCallback(
    (allErrors: Partial<Record<string, string>>, name: string) => {
      const next = allErrors[name];
      setFieldErrors(prev => {
        if (prev[name] === next) return prev;
        if (next == null) {
          if (!(name in prev)) return prev;
          const rest = { ...prev };
          delete rest[name];
          return rest;
        }
        return { ...prev, [name]: next };
      });
    },
    [],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<FormFieldElement>) => {
      const { name, value } = e.target;
      const next = { ...values, [name]: value };
      setValues(next);
      if (validate && (touched[name] || fieldErrors[name] != null)) {
        syncFieldError(validate(next), name);
      }
    },
    [values, touched, fieldErrors, validate, syncFieldError],
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent<FormFieldElement>) => {
      const { name } = e.target;
      setTouched(prev => (prev[name] ? prev : { ...prev, [name]: true }));
      if (validate) syncFieldError(validate(values), name);
    },
    [values, validate, syncFieldError],
  );

  const handleSubmit = (save: (values: T) => Promise<void>) => async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    if (validate) {
      const errors = validate(values);
      const keys = Object.keys(errors);
      if (keys.length > 0) {
        setFieldErrors(errors);
        setTouched(Object.keys(values).reduce<Partial<Record<string, boolean>>>((acc, k) => {
          acc[k] = true;
          return acc;
        }, {}));
        document.querySelector<HTMLElement>(`[name="${keys[0]}"]`)?.focus();
        return;
      }
      setFieldErrors({});
    }
    setIsSaving(true);
    try {
      await save(values);
      setFieldErrors({});
    } catch (err) {
      setSaveError(
        `${errorPrefix}: ` + (err instanceof Error ? err.message : 'An unexpected error occurred.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return { values, setValues, handleChange, handleBlur, touched, fieldErrors, isSaving, saveError, handleSubmit };
}
