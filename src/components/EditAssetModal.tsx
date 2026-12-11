import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useAsset, type AssetImageChange } from '../contexts/AssetContext';
import FormModal from './ui/FormModal';
import Toast from './ui/Toast';
import AssetFormFields from './AssetFormFields';
import AssetImageField from './AssetImageField';
import { validateImageFile } from '../lib/assetImage';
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

type Notice = { message: string; variant: 'warning' };

interface ImageState {
  assetId: string | null;
  change: AssetImageChange;
  error: string | null;
}

export default function EditAssetModal() {
  const {
    isEditModalOpen, setIsEditModalOpen, updateAsset, editingAsset, setEditingAsset,
    subsidiaries, categories1, categories2, itemStatuses,
  } = useAsset();
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [toast, setToast] = useState<Notice | null>(null);
  const [imageState, setImageState] = useState<ImageState>({ assetId: null, change: {}, error: null });

  const editingAssetId = editingAsset?.id ?? null;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the photo state when a different asset is opened
    setImageState({ assetId: editingAssetId, change: {}, error: null });
  }, [editingAssetId]);

  const pendingFile = imageState.change.file ?? null;
  const previewUrl = useMemo(
    () => (pendingFile ? URL.createObjectURL(pendingFile) : null),
    [pendingFile],
  );

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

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

  const handleClose = () => {
    if (form.isSaving) return;
    setSubmitAttempted(false);
    setIsEditModalOpen(false);
    setEditingAsset(null);
  };

  const handleSelectImage = (file: File) => {
    const error = validateImageFile(file);
    if (error) {
      setImageState(prev => ({ ...prev, error }));
      return;
    }
    setImageState(prev => ({ ...prev, change: { file }, error: null }));
  };

  const handleRemoveImage = () => {
    setImageState(prev => ({
      ...prev,
      // Removing a newly picked file falls back to the stored photo; removing the
      // stored photo marks it for deletion.
      change: prev.change.file ? {} : { remove: true },
      error: null,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    if (!editingAsset) return;
    const asset = editingAsset;
    setSubmitAttempted(true);
    return form.handleSubmit(async values => {
      const payload = toAssetPayload(values);
      const hasImageChange = Boolean(imageState.change.file || imageState.change.remove);
      const result = hasImageChange
        ? await updateAsset(asset.id, payload, imageState.change)
        : await updateAsset(asset.id, payload);

      setSubmitAttempted(false);
      setIsEditModalOpen(false);
      setEditingAsset(null);
      if (result?.imageWarning) setToast({ message: result.imageWarning, variant: 'warning' });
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
    <>
      {editingAsset && (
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
            imageField={
              <AssetImageField
                currentPath={imageState.change.remove ? null : editingAsset.imagePath}
                pendingFile={pendingFile}
                previewUrl={previewUrl}
                error={imageState.error}
                disabled={form.isSaving}
                removing={imageState.change.remove}
                onSelect={handleSelectImage}
                onRemove={handleRemoveImage}
              />
            }
          />
        </FormModal>
      )}
      <Toast
        message={toast?.message ?? null}
        icon={toast ? <AlertTriangle className="h-4 w-4 text-warning shrink-0" /> : undefined}
        onClose={() => setToast(null)}
      />
    </>
  );
}
