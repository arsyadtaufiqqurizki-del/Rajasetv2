import React from 'react';
import AutocompleteInput from './ui/AutocompleteInput';
import DatePicker from './ui/DatePicker';
import { applyListedChange, applyVerificationChange } from '../lib/assetRules';
import { formatCostInput } from '../lib/money';
import type { EntityForm } from '../hooks/useEntityForm';
import type { AssetFormValues } from '../lib/assetForm';

const LABEL_CLASS = 'text-sm font-semibold text-on-surface';
const INPUT_CLASS =
  'w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary focus-visible:ring-2 focus-visible:ring-primary';
const TOGGLABLE_INPUT_CLASS =
  'w-full rounded-lg border border-outline-variant px-4 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary focus-visible:ring-2 focus-visible:ring-primary';
const ERROR_BORDER_CLASS = 'border-error focus:border-error focus:ring-error';
const DISABLED_BG_CLASS = 'bg-surface-container text-on-surface-variant cursor-not-allowed';
const ENABLED_BG_CLASS = 'bg-surface-container-lowest';
const HELP_CLASS = 'text-xs text-on-surface-variant';
const ERROR_CLASS = 'text-xs text-error';
const RADIO_CLASS =
  'h-4 w-4 border-outline-variant text-primary focus:ring-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed';

interface AssetFormFieldsProps {
  form: EntityForm<AssetFormValues>;
  subsidiaries: string[];
  categories1: string[];
  categories2: string[];
  itemStatuses: string[];
  /** Photo picker owned by the modal; the form itself never stores files. */
  imageField?: React.ReactNode;
}

function fieldId(name: string): string {
  return `asset-${name}`;
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <div>
        <h3 id={id} className="text-sm font-semibold text-on-surface">
          {title}
        </h3>
        <p className="text-sm text-on-surface-variant">{description}</p>
      </div>
      {children}
    </section>
  );
}

export default function AssetFormFields({
  form,
  subsidiaries,
  categories1,
  categories2,
  itemStatuses,
  imageField,
}: AssetFormFieldsProps) {
  const { values, setValues, handleChange, handleBlur, fieldErrors } = form;

  const isUnlimitedLife = values.lifeInMonths === 'Unlimited';
  const isAudited = values.listed === 'Audited';

  const handleVerificationChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.value;
    setValues(prev => applyVerificationChange(prev, value));
  };

  const handleListedChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.value;
    setValues(prev => applyListedChange(prev, value));
  };

  const handleCostChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCostInput(e.target.value);
    setValues(prev => ({ ...prev, assetCost: formatted }));
  };

  const handleUnlimitedChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    setValues(prev => ({ ...prev, lifeInMonths: checked ? 'Unlimited' : '60' }));
  };

  const handleDateChange = (fieldName: keyof AssetFormValues) => (iso: string) => {
    handleChange({ target: { name: fieldName, value: iso } } as React.ChangeEvent<HTMLInputElement>);
  };

  const handleDateBlur = (fieldName: keyof AssetFormValues) => () => {
    handleBlur({ target: { name: fieldName } } as React.FocusEvent<HTMLInputElement>);
  };

  const itemStatusOptions = React.useMemo(() => {
    const preset = ['Asset', 'Inventory', 'Needs Review'];
    const extras = [...itemStatuses, values.itemStatus].filter(
      (s): s is string => Boolean(s) && !preset.includes(s),
    );
    return [...preset, ...Array.from(new Set(extras))];
  }, [itemStatuses, values.itemStatus]);

  const errorFor = (name: keyof AssetFormValues): string | undefined => fieldErrors[name];

  const describedByFor = (name: keyof AssetFormValues, helpId?: string): string | undefined => {
    const parts = [helpId, errorFor(name) ? `${fieldId(name)}-error` : undefined].filter(
      (p): p is string => Boolean(p),
    );
    return parts.length > 0 ? parts.join(' ') : undefined;
  };

  const textInputClass = (name: keyof AssetFormValues, base: string = INPUT_CLASS): string =>
    errorFor(name) ? `${base} ${ERROR_BORDER_CLASS}` : base;

  const renderError = (name: keyof AssetFormValues) => {
    const message = errorFor(name);
    if (!message) return null;
    return (
      <p id={`${fieldId(name)}-error`} className={ERROR_CLASS}>
        {message}
      </p>
    );
  };

  const masterDataHelp = (id: string) => (
    <p id={id} className={HELP_CLASS}>
      Select an existing value or type a new one.
    </p>
  );

  return (
    <div className="flex flex-col gap-8">
      <ol
        aria-label="Form sections"
        className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-medium text-on-surface-variant"
      >
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-on-primary"
          >
            1
          </span>
          Identity
        </li>
        <li aria-hidden="true" className="text-outline-variant">
          ───
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-container-high text-[11px] font-semibold text-on-surface-variant"
          >
            2
          </span>
          Classification &amp; value
        </li>
        <li aria-hidden="true" className="text-outline-variant">
          ───
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-container-high text-[11px] font-semibold text-on-surface-variant"
          >
            3
          </span>
          Status
        </li>
        <li aria-hidden="true" className="text-outline-variant">
          ───
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-container-high text-[11px] font-semibold text-on-surface-variant"
          >
            4
          </span>
          Photo &amp; QR
        </li>
      </ol>

      <Section
        id="asset-section-identity"
        title="Identity"
        description="Core identifiers from the purchase document or physical inventory."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex flex-col gap-1.5 sm:col-span-1">
            <label className={LABEL_CLASS} htmlFor={fieldId('assetNumber')}>
              Asset Number *
            </label>
            <input
              required
              aria-required="true"
              data-autofocus="true"
              id={fieldId('assetNumber')}
              name="assetNumber"
              value={values.assetNumber}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="e.g. AST-2026-001"
              aria-invalid={errorFor('assetNumber') ? true : undefined}
              aria-describedby={describedByFor('assetNumber')}
              className={textInputClass('assetNumber')}
            />
            {renderError('assetNumber')}
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-1">
            <label className={LABEL_CLASS} htmlFor={fieldId('assetBook')}>
              Asset Book *
            </label>
            <input
              required
              aria-required="true"
              id={fieldId('assetBook')}
              name="assetBook"
              value={values.assetBook}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="e.g. Corporate, Tax, AMT"
              aria-invalid={errorFor('assetBook') ? true : undefined}
              aria-describedby={describedByFor('assetBook')}
              className={textInputClass('assetBook')}
            />
            {renderError('assetBook')}
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label className={LABEL_CLASS} htmlFor={fieldId('assetDescription')}>
              Asset Description *
            </label>
            <input
              required
              aria-required="true"
              id={fieldId('assetDescription')}
              name="assetDescription"
              value={values.assetDescription}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="e.g. MacBook Pro M3"
              aria-invalid={errorFor('assetDescription') ? true : undefined}
              aria-describedby={describedByFor('assetDescription')}
              className={textInputClass('assetDescription')}
            />
            {renderError('assetDescription')}
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-1">
            <label className={LABEL_CLASS} htmlFor={fieldId('subsidiary')}>
              Subsidiary *
            </label>
            <AutocompleteInput
              required
              id={fieldId('subsidiary')}
              name="subsidiary"
              value={values.subsidiary}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="e.g. PT Raja Prima"
              options={subsidiaries}
              invalid={errorFor('subsidiary') ? true : undefined}
              describedBy={describedByFor('subsidiary', `${fieldId('subsidiary')}-help`)}
            />
            {masterDataHelp(`${fieldId('subsidiary')}-help`)}
            {renderError('subsidiary')}
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-1">
            <label className={LABEL_CLASS} htmlFor={fieldId('datePlaceInService')}>
              Date Placed in Service *
            </label>
            <DatePicker
              id={fieldId('datePlaceInService')}
              name="datePlaceInService"
              value={values.datePlaceInService}
              onChange={handleDateChange('datePlaceInService')}
              onBlur={handleDateBlur('datePlaceInService')}
              invalid={errorFor('datePlaceInService') ? true : undefined}
              describedBy={describedByFor('datePlaceInService')}
            />
            {renderError('datePlaceInService')}
          </div>
        </div>
      </Section>

      <Section
        id="asset-section-classification"
        title="Classification & value"
        description="How the asset is grouped, how many units, and what it is worth."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex flex-col gap-1.5">
            <label className={LABEL_CLASS} htmlFor={fieldId('categorySegment1')}>
              Asset Class
            </label>
            <AutocompleteInput
              id={fieldId('categorySegment1')}
              name="categorySegment1"
              value={values.categorySegment1}
              onChange={handleChange}
              placeholder="e.g. Electronics"
              options={categories1}
              describedBy={`${fieldId('categorySegment1')}-help`}
            />
            {masterDataHelp(`${fieldId('categorySegment1')}-help`)}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={LABEL_CLASS} htmlFor={fieldId('categorySegment2')}>
              Location
            </label>
            <AutocompleteInput
              id={fieldId('categorySegment2')}
              name="categorySegment2"
              value={values.categorySegment2}
              onChange={handleChange}
              placeholder="e.g. Location"
              options={categories2}
              describedBy={`${fieldId('categorySegment2')}-help`}
            />
            {masterDataHelp(`${fieldId('categorySegment2')}-help`)}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={LABEL_CLASS} htmlFor={fieldId('assetUnits')}>
              Asset Units
            </label>
            <input
              type="number"
              id={fieldId('assetUnits')}
              name="assetUnits"
              value={values.assetUnits}
              onChange={handleChange}
              onBlur={handleBlur}
              min="1"
              aria-invalid={errorFor('assetUnits') ? true : undefined}
              aria-describedby={describedByFor('assetUnits')}
              className={textInputClass('assetUnits')}
            />
            {renderError('assetUnits')}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={LABEL_CLASS} htmlFor={fieldId('assetCost')}>
              Asset Cost *
            </label>
            <div className="relative">
              <span aria-hidden="true" className="absolute inset-y-0 left-4 flex items-center text-sm text-on-surface-variant">
                $
              </span>
              <input
                required
                aria-required="true"
                id={fieldId('assetCost')}
                name="assetCost"
                type="text"
                value={values.assetCost}
                onChange={handleCostChange}
                onBlur={handleBlur}
                placeholder="2,499.00"
                aria-invalid={errorFor('assetCost') ? true : undefined}
                aria-describedby={describedByFor('assetCost', `${fieldId('assetCost')}-help`)}
                className={`${textInputClass('assetCost')} pl-8`}
              />
            </div>
            <p id={`${fieldId('assetCost')}-help`} className={HELP_CLASS}>
              Numbers only, e.g. 2,499.00
            </p>
            {renderError('assetCost')}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={LABEL_CLASS} id={`${fieldId('depreciationMethod')}-label`}>
              Depreciation Method
            </label>
            <div
              role="radiogroup"
              aria-labelledby={`${fieldId('depreciationMethod')}-label`}
              className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5"
            >
              {['Straight Line', 'Declining Balance', 'Units of Production'].map(method => {
                const isUnavailable = method === 'Units of Production';
                return (
                  <label
                    key={method}
                    className={`flex items-center gap-2 text-sm ${isUnavailable ? 'text-on-surface-variant cursor-not-allowed' : 'text-on-surface cursor-pointer'}`}
                  >
                    <input
                      type="radio"
                      name="depreciationMethod"
                      value={method}
                      checked={values.depreciationMethod === method}
                      onChange={handleChange}
                      disabled={isUnavailable}
                      className={RADIO_CLASS}
                    />
                    {method}
                    {isUnavailable && (
                      <span className="text-xs text-on-surface-variant">— unavailable</span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className={LABEL_CLASS} htmlFor={fieldId('lifeInMonths')}>
                Useful Life
              </label>
              <label className="flex items-center gap-2 text-sm text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={isUnlimitedLife}
                  onChange={handleUnlimitedChange}
                  className="rounded border-outline-variant text-primary focus:ring-primary focus-visible:ring-2 focus-visible:ring-primary h-4 w-4"
                />
                Unlimited
              </label>
            </div>
            <div className="relative">
              <input
                type={isUnlimitedLife ? 'text' : 'number'}
                id={fieldId('lifeInMonths')}
                name="lifeInMonths"
                value={values.lifeInMonths}
                onChange={handleChange}
                onBlur={handleBlur}
                disabled={isUnlimitedLife}
                min={isUnlimitedLife ? undefined : '1'}
                aria-invalid={errorFor('lifeInMonths') ? true : undefined}
                aria-describedby={describedByFor('lifeInMonths')}
                className={`${textInputClass('lifeInMonths', TOGGLABLE_INPUT_CLASS)} ${isUnlimitedLife ? DISABLED_BG_CLASS : `${ENABLED_BG_CLASS} pr-20`}`}
              />
              {!isUnlimitedLife && (
                <span aria-hidden="true" className="absolute inset-y-0 right-4 flex items-center text-sm text-on-surface-variant">
                  months
                </span>
              )}
            </div>
            {isUnlimitedLife ? (
              <p className={HELP_CLASS}>No depreciation end date.</p>
            ) : (
              renderError('lifeInMonths')
            )}
          </div>
        </div>
      </Section>

      <Section
        id="asset-section-status"
        title="Status & verification"
        description="Operational condition of the asset and its audit state."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex flex-col gap-1.5">
            <label className={LABEL_CLASS} id={`${fieldId('status')}-label`}>
              Current Status
            </label>
            <div
              role="radiogroup"
              aria-labelledby={`${fieldId('status')}-label`}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5"
            >
              {['Active', 'In Maintenance', 'Needs Service', 'Under Review', 'Broken', 'Lost', 'Retired', 'Disposal'].map(option => (
                <label key={option} className="flex items-center gap-2 text-sm text-on-surface cursor-pointer">
                  <input
                    type="radio"
                    name="status"
                    value={option}
                    checked={values.status === option}
                    onChange={handleChange}
                    className={RADIO_CLASS}
                  />
                  {option}
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={LABEL_CLASS} id={`${fieldId('itemStatus')}-label`}>
              Item Status
            </label>
            <div
              role="radiogroup"
              aria-labelledby={`${fieldId('itemStatus')}-label`}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5"
            >
              {itemStatusOptions.map(option => (
                <label key={option} className="flex items-center gap-2 text-sm text-on-surface cursor-pointer">
                  <input
                    type="radio"
                    name="itemStatus"
                    value={option}
                    checked={values.itemStatus === option}
                    onChange={handleChange}
                    className={RADIO_CLASS}
                  />
                  {option}
                </label>
              ))}
            </div>
          </div>
          <div
            role="group"
            aria-labelledby="asset-verification-details-heading"
            className="flex flex-col gap-5 rounded-lg bg-surface-container-low p-4 sm:col-span-2"
          >
            <h4 id="asset-verification-details-heading" className="text-sm font-semibold text-on-surface">
              Verification details
            </h4>
            <div className="flex flex-col gap-1.5">
              <label className={LABEL_CLASS} id={`${fieldId('listed')}-label`}>
                Listed
              </label>
              <div
                role="radiogroup"
                aria-labelledby={`${fieldId('listed')}-label`}
                className="flex items-center gap-4 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5"
              >
                {['Audited', 'Non-Listed'].map(option => (
                  <label key={option} className="flex items-center gap-2 text-sm text-on-surface cursor-pointer">
                    <input
                      type="radio"
                      name="listed"
                      value={option}
                      checked={values.listed === option}
                      onChange={handleListedChange}
                      className={RADIO_CLASS}
                    />
                    {option}
                  </label>
                ))}
              </div>
              {isAudited && (
                <p className={HELP_CLASS}>Audited assets are verified automatically.</p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="flex flex-col gap-1.5">
                <label className={LABEL_CLASS} id={`${fieldId('verification')}-label`}>
                  Verification
                </label>
                <div
                  role="radiogroup"
                  aria-labelledby={`${fieldId('verification')}-label`}
                  className="flex items-center gap-4 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2.5"
                >
                  {['No', 'Yes'].map(option => {
                    const isLockedByAudited = option === 'No' && isAudited;
                    return (
                      <label
                        key={option}
                        className={`flex items-center gap-2 text-sm ${isLockedByAudited ? 'text-on-surface-variant cursor-not-allowed' : 'text-on-surface cursor-pointer'}`}
                      >
                        <input
                          type="radio"
                          name="verification"
                          value={option}
                          checked={values.verification === option}
                          onChange={handleVerificationChange}
                          disabled={isLockedByAudited}
                          className={RADIO_CLASS}
                        />
                        {option}
                        {isLockedByAudited && (
                          <span className="text-xs text-on-surface-variant">(Audited requires Yes)</span>
                        )}
                      </label>
                    );
                  })}
                </div>
                {values.verification !== 'Yes' && !isAudited && (
                  <p className={HELP_CLASS}>Choose Yes to set a verification date.</p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <label className={LABEL_CLASS} htmlFor={fieldId('verificationDate')}>
                  Verification Date
                </label>
                <DatePicker
                  id={fieldId('verificationDate')}
                  name="verificationDate"
                  value={values.verificationDate}
                  onChange={handleDateChange('verificationDate')}
                  onBlur={handleDateBlur('verificationDate')}
                  disabled={values.verification !== 'Yes'}
                />
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section
        id="asset-section-photo"
        title="Photo & QR"
        description="Attach a photo for quick visual identification. A QR code is generated automatically from the Asset Number once the asset is saved."
      >
        {imageField ?? (
          <p className="rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest px-4 py-3 text-sm text-on-surface-variant">
            Save the asset first to attach a photo.
          </p>
        )}
      </Section>
    </div>
  );
}
