import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useAsset } from '../contexts/AssetContext';
import FormModal from './ui/FormModal';
import Toast from './ui/Toast';
import AssetFormFields from './AssetFormFields';
import AssetImageField from './AssetImageField';
import { validateImageFile } from '../lib/assetImage';
import {
  EMPTY_ASSET_FORM,
  REQUIRED_ASSET_FIELDS,
  countRequiredReady,
  toAssetPayload,
  validateAssetForm,
} from '../lib/assetForm';
import { useEntityForm } from '../hooks/useEntityForm';

const TITLE_ID = 'add-asset-modal-title';

type Notice = { message: string; variant: 'success' | 'warning' };

export default function AddAssetModal() {
  const {
    isAddModalOpen, setIsAddModalOpen, addAsset, setQrAsset,
    subsidiaries, categories1, categories2, itemStatuses,
  } = useAsset();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  const previewUrl = useMemo(
    () => (pendingImage ? URL.createObjectURL(pendingImage) : null),
    [pendingImage],
  );

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const form = useEntityForm({
    initialValues: EMPTY_ASSET_FORM,
    // Opening or closing clears the spinner and the banner. No `seed`, so the typed
    // values survive a Cancel — reopening shows the form as the user left it. Only a
    // successful save blanks it, below.
    resetKey: isAddModalOpen,
    errorPrefix: 'Failed to save asset',
    validate: validateAssetForm,
  });

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.variant === 'warning' ? 5000 : 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleClose = () => {
    if (form.isSaving) return;
    setSubmitAttempted(false);
    setPendingImage(null);
    setImageError(null);
    setIsAddModalOpen(false);
  };

  const handleSelectImage = (file: File) => {
    const error = validateImageFile(file);
    if (error) {
      setImageError(error);
      return;
    }
    setImageError(null);
    setPendingImage(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    setSubmitAttempted(true);
    return form.handleSubmit(async values => {
      const payload = toAssetPayload(values);
      const result = pendingImage
        ? await addAsset(payload, { imageFile: pendingImage })
        : await addAsset(payload);

      setSubmitAttempted(false);
      setPendingImage(null);
      setImageError(null);
      setIsAddModalOpen(false);
      form.setValues(EMPTY_ASSET_FORM);

      if (result?.imageWarning) {
        setNotice({ message: result.imageWarning, variant: 'warning' });
      } else {
        setNotice({ message: `Asset ${values.assetNumber} saved.`, variant: 'success' });
        // The QR modal would cover the toast, so it only opens on a clean save.
        if (result?.asset) setQrAsset?.(result.asset);
      }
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
      <FormModal
        isOpen={isAddModalOpen}
        titleId={TITLE_ID}
        title="Add new asset"
        subtitle="Record an asset from purchase or physical inventory."
        headerStatus={headerStatus}
        closeLabel="Close add asset form"
        onClose={handleClose}
        onSubmit={handleSubmit}
        submitLabel="Save Asset"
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
              currentPath={null}
              pendingFile={pendingImage}
              previewUrl={previewUrl}
              error={imageError}
              disabled={form.isSaving}
              onSelect={handleSelectImage}
              onRemove={() => {
                setPendingImage(null);
                setImageError(null);
              }}
            />
          }
        />
      </FormModal>
      <Toast
        message={notice?.message ?? null}
        icon={notice?.variant === 'warning' ? <AlertTriangle className="h-4 w-4 text-warning shrink-0" /> : undefined}
        onClose={() => setNotice(null)}
      />
    </>
  );
}
