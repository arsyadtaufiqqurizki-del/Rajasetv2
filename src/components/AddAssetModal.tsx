import { useEffect, useState } from 'react';
import { useAsset } from '../contexts/AssetContext';
import FormModal from './ui/FormModal';
import Toast from './ui/Toast';
import AssetFormFields from './AssetFormFields';
import {
  EMPTY_ASSET_FORM,
  REQUIRED_ASSET_FIELDS,
  countRequiredReady,
  toAssetPayload,
  validateAssetForm,
} from '../lib/assetForm';
import { useEntityForm } from '../hooks/useEntityForm';

const TITLE_ID = 'add-asset-modal-title';

export default function AddAssetModal() {
  const { isAddModalOpen, setIsAddModalOpen, addAsset, subsidiaries, categories1, categories2, itemStatuses } = useAsset();
  const [notice, setNotice] = useState<string | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);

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
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleClose = () => {
    if (form.isSaving) return;
    setSubmitAttempted(false);
    setIsAddModalOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    setSubmitAttempted(true);
    return form.handleSubmit(async values => {
      await addAsset(toAssetPayload(values));
      setNotice(`Asset ${values.assetNumber} saved.`);
      setSubmitAttempted(false);
      setIsAddModalOpen(false);
      form.setValues(EMPTY_ASSET_FORM);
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
        />
      </FormModal>
      <Toast message={notice} onClose={() => setNotice(null)} />
    </>
  );
}
