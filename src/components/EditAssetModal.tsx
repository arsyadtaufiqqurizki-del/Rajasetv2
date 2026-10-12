import { useState } from 'react';
import { useAsset } from '../contexts/AssetContext';
import FormModal from './ui/FormModal';
import AssetFormFields from './AssetFormFields';
import {
  EMPTY_ASSET_FORM,
  REQUIRED_ASSET_FIELDS,
  assetToFormValues,
  countRequiredReady,
  toAssetPayload,
  validateAssetForm,
} from '../lib/assetForm';
import { useEntityForm } from '../hooks/useEntityForm';

const TITLE_ID = 'edit-asset-modal-title';

export default function EditAssetModal() {
  const { isEditModalOpen, setIsEditModalOpen, updateAsset, editingAsset, setEditingAsset, subsidiaries, categories1, categories2, itemStatuses } = useAsset();
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const form = useEntityForm({
    // Only reached when the modal is opened without a row; the early return below
    // means the blank form is never rendered.
    initialValues: EMPTY_ASSET_FORM,
    resetKey: editingAsset,
    // Re-hydrating on every row change, and on mount when a row is already picked.
    // Clearing the row (after a save, or on Cancel) seeds nothing, so the fields
    // are left as they were while the modal unmounts.
    seed: () => (editingAsset ? assetToFormValues(editingAsset) : null),
    errorPrefix: 'Failed to update asset',
    validate: validateAssetForm,
  });

  if (!editingAsset) return null;

  const handleClose = () => {
    if (form.isSaving) return;
    setSubmitAttempted(false);
    setIsEditModalOpen(false);
    setEditingAsset(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    setSubmitAttempted(true);
    return form.handleSubmit(async values => {
      await updateAsset(editingAsset.id, toAssetPayload(values));
      setSubmitAttempted(false);
      setIsEditModalOpen(false);
      setEditingAsset(null);
    })(e);
  };

  const ready = countRequiredReady(form.values);
  const total = REQUIRED_ASSET_FIELDS.length;
  const missingCount = REQUIRED_ASSET_FIELDS.filter(field => form.values[field].trim() === '').length;
  const headerStatus =
    submitAttempted && missingCount > 0 ? (
      <p role="alert" className="text-sm font-medium text-error">
        Complete {missingCount} required field{missingCount === 1 ? '' : 's'} to save.
      </p>
    ) : (
      <p className="text-sm text-on-surface-variant">
        {ready} of {total} required ready
      </p>
    );

  return (
    <FormModal
      isOpen={isEditModalOpen}
      titleId={TITLE_ID}
      title="Edit Asset"
      subtitle="Update the asset details below."
      headerStatus={headerStatus}
      closeLabel="Close edit asset form"
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitLabel="Update Asset"
      isSaving={form.isSaving}
      error={form.saveError}
      noValidate
      stickyFooter
      footerNote="Required fields marked *."
      className="max-w-4xl max-h-[90vh] flex flex-col"
    >
      <AssetFormFields
        form={form}
        subsidiaries={subsidiaries}
        categories1={categories1}
        categories2={categories2}
        itemStatuses={itemStatuses}
      />
    </FormModal>
  );
}
