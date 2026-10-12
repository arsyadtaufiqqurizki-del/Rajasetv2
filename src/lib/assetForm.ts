import { formatCostInput, parseCost } from './money';
import type { Asset, AssetInput } from '../types/asset';

/**
 * The shape of the Asset form and the mappings at its two edges — the blank form
 * Add opens with, and the payload both modals save. Split out of AssetFormFields
 * in Step 6 of "refactoring v2.md" so the pure parts can be tested (and imported)
 * without rendering 16 fields.
 */

/** Every field is a string while it is in the form; `verification` only becomes a boolean on save. */
export type AssetFormValues = {
  assetBook: string;
  subsidiary: string;
  assetNumber: string;
  assetDescription: string;
  assetCost: string;
  datePlaceInService: string;
  assetUnits: string;
  categorySegment1: string;
  categorySegment2: string;
  depreciationMethod: string;
  lifeInMonths: string;
  listed: string;
  status: string;
  verification: string;
  verificationDate: string;
  itemStatus: string;
};

/** A blank form — what AddAssetModal opens with and returns to after a successful save. */
export const EMPTY_ASSET_FORM: AssetFormValues = {
  assetBook: '',
  subsidiary: '',
  assetNumber: '',
  assetDescription: '',
  assetCost: '',
  datePlaceInService: '',
  assetUnits: '1',
  categorySegment1: '',
  categorySegment2: '',
  depreciationMethod: 'Straight Line',
  lifeInMonths: '60',
  listed: 'Audited',
  status: 'Active',
  verification: 'No',
  verificationDate: '',
  itemStatus: '',
};

export const REQUIRED_ASSET_FIELDS = [
  'assetBook',
  'subsidiary',
  'assetNumber',
  'assetDescription',
  'assetCost',
  'datePlaceInService',
] as const;

export type RequiredAssetField = (typeof REQUIRED_ASSET_FIELDS)[number];

const REQUIRED_ASSET_LABELS: Record<RequiredAssetField, string> = {
  assetBook: 'Asset Book',
  subsidiary: 'Subsidiary',
  assetNumber: 'Asset Number',
  assetDescription: 'Asset Description',
  assetCost: 'Asset Cost',
  datePlaceInService: 'Date Placed in Service',
};

export function countRequiredReady(values: AssetFormValues): number {
  return REQUIRED_ASSET_FIELDS.filter(field => values[field].trim() !== '').length;
}

export function validateAssetForm(
  values: AssetFormValues,
): Partial<Record<keyof AssetFormValues, string>> {
  const errors: Partial<Record<keyof AssetFormValues, string>> = {};
  for (const field of REQUIRED_ASSET_FIELDS) {
    if (values[field].trim() === '') {
      errors[field] = `${REQUIRED_ASSET_LABELS[field]} is required.`;
    }
  }
  if (values.assetCost.trim() !== '' && parseCost(values.assetCost) <= 0) {
    errors.assetCost = 'Enter a valid cost greater than 0.';
  }
  const units = Number(values.assetUnits);
  if (values.assetUnits.trim() !== '' && (!Number.isFinite(units) || units <= 0)) {
    errors.assetUnits = 'Asset units must be greater than 0.';
  }
  if (
    values.lifeInMonths !== 'Unlimited' &&
    values.lifeInMonths.trim() !== '' &&
    (!Number.isFinite(Number(values.lifeInMonths)) || Number(values.lifeInMonths) <= 0)
  ) {
    errors.lifeInMonths = 'Useful life must be greater than 0.';
  }
  return errors;
}

/** Form values -> the payload addAsset/updateAsset take: commas out of the cost, verification back to a boolean. */
export function toAssetPayload(values: AssetFormValues): AssetInput {
  return {
    ...values,
    assetCost: values.assetCost.replace(/,/g, ''),
    verification: values.verification === 'Yes',
  };
}

/**
 * A stored row -> the form EditAssetModal opens with. Two things happen here that
 * Add has no equivalent for: the cost is stored unformatted, so it goes back
 * through the same formatter the field uses (difference 1 of the four Step 6
 * listed in "refactoring v2.md"), and verification comes back as a boolean.
 */
export function assetToFormValues(asset: Asset): AssetFormValues {
  return {
    assetBook: asset.assetBook,
    subsidiary: asset.subsidiary || '',
    assetNumber: asset.assetNumber,
    assetDescription: asset.assetDescription,
    assetCost: formatCostInput(asset.assetCost || ''),
    datePlaceInService: asset.datePlaceInService,
    assetUnits: asset.assetUnits,
    categorySegment1: asset.categorySegment1,
    categorySegment2: asset.categorySegment2,
    depreciationMethod: asset.depreciationMethod,
    lifeInMonths: asset.lifeInMonths,
    listed: asset.listed,
    status: asset.status,
    verification: asset.verification ? 'Yes' : 'No',
    verificationDate: asset.verificationDate || '',
    itemStatus: asset.itemStatus || '',
  };
}
