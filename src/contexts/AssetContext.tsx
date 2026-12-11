import { createContext, useState, useContext, useEffect, useCallback, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { fetchAllRows } from '../lib/supabase/fetchAllRows';
import { batchDelete, batchUpdate } from '../lib/supabase/batchWrite';
import { useLookupTable } from '../hooks/useLookupTable';
import { useEntityModals } from '../hooks/useEntityModals';
import { logActivity } from '../lib/activityLogger';
import {
  deleteAssetImage,
  deleteAssetImages,
  invalidateAssetImageCache,
  toAssetImageError,
  uploadAssetImage,
} from '../lib/assetImage';
import type { Asset, AssetBulkPatch, AssetInput } from '../types/asset';

export type { Asset } from '../types/asset';

export type AssetSaveResult = { asset: Asset; imageWarning?: string };
export type AddAssetOptions = { skipLog?: boolean; imageFile?: File };
export type AssetImageChange = { file?: File; remove?: boolean };

interface AssetContextType {
  assets: Asset[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  lastFetchedAt: Date | null;
  subsidiaries: string[];
  categories1: string[];
  categories2: string[];
  itemStatuses: string[];
  addAsset: (asset: AssetInput, options?: AddAssetOptions) => Promise<AssetSaveResult>;
  updateAsset: (id: string, asset: AssetInput, imageChange?: AssetImageChange) => Promise<AssetSaveResult>;
  deleteAsset: (id: string) => Promise<void>;
  deleteMultipleAssets: (ids: string[], onProgress?: (processed: number, failed: number) => void) => Promise<void>;
  deleteAllAssets: (onProgress?: (processed: number, failed: number) => void) => Promise<void>;
  bulkUpdateAssets: (
    ids: string[],
    patch: AssetBulkPatch,
    onProgress?: (processed: number, failed: number, total: number) => void,
  ) => Promise<{ updated: number; failed: number }>;
  addSubsidiary: (name: string) => void;
  deleteSubsidiary: (name: string) => void;
  addCategory1: (name: string) => void;
  deleteCategory1: (name: string) => void;
  addCategory2: (name: string) => void;
  deleteCategory2: (name: string) => void;
  addItemStatus: (name: string) => void;
  deleteItemStatus: (name: string) => void;
  isAddModalOpen: boolean;
  setIsAddModalOpen: (isOpen: boolean) => void;
  isEditModalOpen: boolean;
  setIsEditModalOpen: (isOpen: boolean) => void;
  editingAsset: Asset | null;
  setEditingAsset: (asset: Asset | null) => void;
  qrAsset: Asset | null;
  setQrAsset: (asset: Asset | null) => void;
}

const AssetContext = createContext<AssetContextType | undefined>(undefined);

const computeStatusLevel = (status: string): Asset['statusLevel'] => {
  const s = status.toLowerCase();
  if (s === 'active') return 'success';
  if (s.includes('maintenance') || s.includes('review')) return 'warning';
  if (s.includes('service') || s === 'broken' || s === 'lost') return 'error';
  return 'default';
};

interface AssetDbRow {
  id: string;
  asset_book?: string | null;
  subsidiary?: string | null;
  asset_number?: string | null;
  asset_description?: string | null;
  asset_cost?: string | number | null;
  date_place_in_service?: string | null;
  asset_units?: string | number | null;
  category_segment1?: string | null;
  category_segment2?: string | null;
  depreciation_method?: string | null;
  life_in_months?: string | null;
  listed?: string | null;
  status?: string | null;
  verification?: boolean | null;
  verification_date?: string | null;
  item_status?: string | null;
  created_at?: string | null;
  image_path?: string | null;
}

const fromDb = (row: AssetDbRow): Asset => ({
  id: row.id,
  assetBook: row.asset_book ?? '',
  subsidiary: row.subsidiary ?? '',
  assetNumber: row.asset_number ?? '',
  assetDescription: row.asset_description ?? '',
  assetCost: row.asset_cost != null ? String(row.asset_cost) : '',
  datePlaceInService: row.date_place_in_service ?? '',
  assetUnits: row.asset_units != null ? String(row.asset_units) : '',
  categorySegment1: row.category_segment1 ?? '',
  categorySegment2: row.category_segment2 ?? '',
  depreciationMethod: row.depreciation_method ?? '',
  lifeInMonths: row.life_in_months ?? '',
  listed: row.listed ?? '',
  status: row.status ?? '',
  statusLevel: computeStatusLevel(row.status ?? ''),
  verification: row.verification ?? false,
  verificationDate: row.verification_date ?? '',
  itemStatus: row.item_status ?? '',
  createdAt: row.created_at ?? '',
  imagePath: row.image_path ?? '',
});

const toDb = (asset: AssetInput) => ({
  asset_book: asset.assetBook,
  subsidiary: asset.subsidiary,
  asset_number: asset.assetNumber,
  asset_description: asset.assetDescription,
  asset_cost: asset.assetCost ? parseFloat(asset.assetCost.replace(/,/g, '')) : null,
  date_place_in_service: asset.datePlaceInService || null,
  asset_units: asset.assetUnits ? parseFloat(asset.assetUnits) : null,
  category_segment1: asset.categorySegment1,
  category_segment2: asset.categorySegment2,
  depreciation_method: asset.depreciationMethod,
  life_in_months: asset.lifeInMonths,
  listed: asset.listed,
  status: asset.status,
  verification: asset.verification,
  verification_date: asset.verificationDate || null,
  item_status: asset.itemStatus,
});

// Terpisah dari toDb: toDb membangun objek lengkap, jadi field yang tidak diisi
// akan tertimpa null/''. Bulk edit hanya boleh menulis field yang di-enable user.
const toDbPatch = (patch: AssetBulkPatch): Record<string, unknown> => {
  const db: Record<string, unknown> = {};
  if (patch.depreciationMethod !== undefined) db.depreciation_method = patch.depreciationMethod;
  if (patch.listed !== undefined) db.listed = patch.listed;
  if (patch.status !== undefined) db.status = patch.status;
  return db;
};

export function AssetProvider({ children }: { children: ReactNode }) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<Date | null>(null);

  // Four identical master-data tables. The names below are the context's public
  // API; useLookupTable owns the optimistic add/remove.
  const {
    values: subsidiaries, hydrate: hydrateSubsidiaries,
    add: addSubsidiary, remove: deleteSubsidiary,
  } = useLookupTable('subsidiaries');
  const {
    values: categories1, hydrate: hydrateCategories1,
    add: addCategory1, remove: deleteCategory1,
  } = useLookupTable('category_segments_1');
  const {
    values: categories2, hydrate: hydrateCategories2,
    add: addCategory2, remove: deleteCategory2,
  } = useLookupTable('category_segments_2');
  const {
    values: itemStatuses, hydrate: hydrateItemStatuses,
    add: addItemStatus, remove: deleteItemStatus,
  } = useLookupTable('item_statuses');

  const {
    isAddModalOpen, setIsAddModalOpen,
    isEditModalOpen, setIsEditModalOpen,
    editing: editingAsset, setEditing: setEditingAsset,
  } = useEntityModals<Asset>();

  const [qrAsset, setQrAsset] = useState<Asset | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);

    // fetchAllRows pages past Supabase's default 1000-row limit; on a mid-page
    // failure it still returns the chunks that already succeeded, which is what
    // the hand-rolled loop did too.
    const { rows, error: fetchError } = await fetchAllRows<AssetDbRow & { updated_at?: string | null }>('assets', {
      orderBy: { column: 'created_at', ascending: false },
    });
    if (fetchError) setError(fetchError);
    setAssets(rows.map(fromDb));

    const latestUpdateMs = rows.reduce((max, row) => {
      const t = row.updated_at ? new Date(row.updated_at).getTime() : 0;
      return t > max ? t : max;
    }, 0);
    setLastFetchedAt(latestUpdateMs > 0 ? new Date(latestUpdateMs) : null);

    const [subRes, cat1Res, cat2Res, itemStatusRes] = await Promise.all([
      supabase.from('subsidiaries').select('name').order('name'),
      supabase.from('category_segments_1').select('name').order('name'),
      supabase.from('category_segments_2').select('name').order('name'),
      supabase.from('item_statuses').select('name').order('name'),
    ]);

    if (!subRes.error) hydrateSubsidiaries((subRes.data ?? []).map(r => r.name));
    if (!cat1Res.error) hydrateCategories1((cat1Res.data ?? []).map(r => r.name));
    if (!cat2Res.error) hydrateCategories2((cat2Res.data ?? []).map(r => r.name));
    if (!itemStatusRes.error) hydrateItemStatuses((itemStatusRes.data ?? []).map(r => r.name));

    setLoading(false);
  }, [hydrateSubsidiaries, hydrateCategories1, hydrateCategories2, hydrateItemStatuses]);

  // Fetch-on-mount: intentional external sync. State settles after the awaited
  // Supabase calls inside fetchAll, not synchronously in this effect.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount, see above
    fetchAll();
  }, [fetchAll]);

  const addAsset = async (newAssetData: AssetInput, options?: AddAssetOptions): Promise<AssetSaveResult> => {
    const { skipLog = false, imageFile } = options ?? {};

    if (newAssetData.subsidiary) addSubsidiary(newAssetData.subsidiary);
    if (newAssetData.categorySegment1) addCategory1(newAssetData.categorySegment1);
    if (newAssetData.categorySegment2) addCategory2(newAssetData.categorySegment2);
    if (newAssetData.itemStatus) addItemStatus(newAssetData.itemStatus);

    const { data, error } = await supabase
      .from('assets')
      .insert(toDb(newAssetData))
      .select()
      .single();

    if (error) { setError(error.message); throw error; }

    let savedAsset = fromDb(data);
    let imageWarning: string | undefined;
    let uploadedPath: string | null = null;

    if (imageFile) {
      try {
        uploadedPath = await uploadAssetImage(savedAsset.id, imageFile);
        const { data: withImage, error: imageError } = await supabase
          .from('assets')
          .update({ image_path: uploadedPath })
          .eq('id', savedAsset.id)
          .select()
          .single();

        if (imageError) throw imageError;
        savedAsset = fromDb(withImage);
      } catch (imageUploadError) {
        // Keep the asset row even when the photo fails; retrying the whole record
        // would otherwise create a duplicate.
        imageWarning = toAssetImageError(imageUploadError);
        if (uploadedPath) {
          invalidateAssetImageCache(uploadedPath);
          void deleteAssetImage(uploadedPath);
        }
      }
    }

    setAssets(prev => [savedAsset, ...prev]);
    setLastFetchedAt(new Date());
    if (!skipLog) {
      logActivity({ actionType: 'ADD_ASSET', entityType: 'asset', entityId: savedAsset.id, details: { assetName: newAssetData.assetDescription, category: newAssetData.categorySegment1 } });
    }
    return { asset: savedAsset, imageWarning };
  };

  const updateAsset = async (
    id: string,
    updatedData: AssetInput,
    imageChange?: AssetImageChange,
  ): Promise<AssetSaveResult> => {
    if (updatedData.subsidiary) addSubsidiary(updatedData.subsidiary);
    if (updatedData.categorySegment1) addCategory1(updatedData.categorySegment1);
    if (updatedData.categorySegment2) addCategory2(updatedData.categorySegment2);
    if (updatedData.itemStatus) addItemStatus(updatedData.itemStatus);

    const oldPath = assets.find(a => a.id === id)?.imagePath ?? '';
    let nextImagePath: string | null | undefined;
    let imageWarning: string | undefined;
    let uploadedPath: string | null = null;

    if (imageChange?.file) {
      try {
        uploadedPath = await uploadAssetImage(id, imageChange.file);
        nextImagePath = uploadedPath;
      } catch (imageUploadError) {
        imageWarning = toAssetImageError(imageUploadError);
      }
    } else if (imageChange?.remove) {
      nextImagePath = null;
    }

    const dbPatch: Record<string, unknown> = toDb(updatedData);
    if (nextImagePath !== undefined) dbPatch.image_path = nextImagePath;

    const { data, error } = await supabase
      .from('assets')
      .update(dbPatch)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      setError(error.message);
      if (uploadedPath) {
        invalidateAssetImageCache(uploadedPath);
        void deleteAssetImage(uploadedPath);
      }
      throw error;
    }

    const savedAsset = fromDb(data);
    setAssets(prev => prev.map(a => a.id === id ? savedAsset : a));
    setLastFetchedAt(new Date());
    logActivity({ actionType: 'UPDATE_ASSET', entityType: 'asset', entityId: id, details: { assetName: updatedData.assetDescription } });

    if (nextImagePath !== undefined && oldPath && oldPath !== nextImagePath) {
      invalidateAssetImageCache(oldPath);
      void deleteAssetImage(oldPath);
    }

    return { asset: savedAsset, imageWarning };
  };

  const deleteAsset = async (id: string) => {
    const target = assets.find(a => a.id === id);
    const { error } = await supabase.from('assets').delete().eq('id', id);
    if (error) { setError(error.message); return; }
    setAssets(prev => prev.filter(a => a.id !== id));
    setLastFetchedAt(new Date());
    if (target?.imagePath) {
      invalidateAssetImageCache(target.imagePath);
      void deleteAssetImage(target.imagePath);
    }
    logActivity({ actionType: 'DELETE_ASSET', entityType: 'asset', details: { assetName: target?.assetDescription ?? '' } });
  };

  const deleteMultipleAssets = async (ids: string[], onProgress?: (processed: number, failed: number) => void) => {
    const idSet = new Set(ids);
    const imagePaths = assets
      .filter(a => idSet.has(a.id) && a.imagePath)
      .map(a => a.imagePath);

    const { succeeded } = await batchDelete('assets', ids, {
      onBatchDeleted: batch => {
        const batchSet = new Set(batch);
        setAssets(prev => prev.filter(a => !batchSet.has(a.id)));
      },
      onProgress,
    });
    if (succeeded > 0) {
      setLastFetchedAt(new Date());
      if (imagePaths.length > 0) void deleteAssetImages(imagePaths);
      logActivity({ actionType: 'BULK_DELETE', entityType: 'asset', details: { count: succeeded } });
    }
  };

  const deleteAllAssets = async (onProgress?: (processed: number, failed: number) => void) => {
    await deleteMultipleAssets(assets.map(a => a.id), onProgress);
  };

  const bulkUpdateAssets = async (
    ids: string[],
    patch: AssetBulkPatch,
    onProgress?: (processed: number, failed: number, total: number) => void,
  ): Promise<{ updated: number; failed: number }> => {
    const dbPatch = toDbPatch(patch);
    const total = ids.length;
    if (Object.keys(dbPatch).length === 0 || total === 0) return { updated: 0, failed: 0 };

    const { succeeded: updated, failed } = await batchUpdate<{ id: string }>('assets', ids, dbPatch, {
      onBatchUpdated: rows => {
        const byId = new Map(rows.map(row => [row.id, fromDb(row)]));
        setAssets(prev => prev.map(a => byId.get(a.id) ?? a));
      },
      onProgress,
    });

    if (updated > 0) {
      setLastFetchedAt(new Date());
      logActivity({
        actionType: 'BULK_UPDATE',
        entityType: 'asset',
        details: { count: updated, fields: Object.keys(patch) },
      });
    }

    return { updated, failed };
  };

  return (
    <AssetContext.Provider value={{
      assets, loading, error, refetch: fetchAll, lastFetchedAt,
      subsidiaries, categories1, categories2, itemStatuses,
      addAsset, updateAsset, deleteAsset, deleteMultipleAssets, deleteAllAssets, bulkUpdateAssets,
      addSubsidiary, deleteSubsidiary, addCategory1, deleteCategory1, addCategory2, deleteCategory2,
      addItemStatus, deleteItemStatus,
      isAddModalOpen, setIsAddModalOpen,
      isEditModalOpen, setIsEditModalOpen,
      editingAsset, setEditingAsset,
      qrAsset, setQrAsset
    }}>
      {children}
    </AssetContext.Provider>
  );
}

export function useAsset() {
  const context = useContext(AssetContext);
  if (context === undefined) {
    throw new Error('useAsset must be used within an AssetProvider');
  }
  return context;
}
